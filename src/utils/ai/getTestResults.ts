// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {LogEventStatus} from '../../constants/log';

import type {
  AiTestPageOpening,
  AiTestResult,
  FullTestRun,
  LogEvent,
  TestMetaPlaceholder,
} from '../../types/internal';

/**
 * Messages of steps of `navigateToPage` and `assertPage`.
 */
const assertPageRegExp = /^Asserts that the document url matches the page "(.+)"$/;
const navigateToPageRegExp = /^Navigate to the page "(.+)"$/;

/**
 * Messages of steps with the request of URL itself (of `navigateToUrl` and `setHeadersAndNavigateToUrl`).
 */
const requestRegExp = /^Navigate to https?:\/\//;

/**
 * Get duration of the step (until the end of the test, if the step has not ended).
 */
const getDurationInMs = ({endTime, time}: LogEvent, testEndTimeInMs: number): number =>
  (endTime ?? testEndTimeInMs) - time;

const findRequest = (logEvents: readonly LogEvent[]): LogEvent | undefined => {
  for (const logEvent of logEvents) {
    const request = requestRegExp.test(logEvent.message)
      ? logEvent
      : findRequest(logEvent.children ?? []);

    if (request !== undefined) {
      return request;
    }
  }

  return undefined;
};

const getPageOpenings = (
  logEvents: readonly LogEvent[],
  testEndTimeInMs: number,
): readonly AiTestPageOpening[] =>
  logEvents.flatMap((logEvent) => {
    const {children = [], endTime, message, payload, time} = logEvent;
    const pageOfNavigation = navigateToPageRegExp.exec(message)?.[1];
    const page = pageOfNavigation ?? assertPageRegExp.exec(message)?.[1];

    if (page === undefined) {
      return getPageOpenings(children, testEndTimeInMs);
    }

    const request = pageOfNavigation === undefined ? undefined : findRequest(children);

    return {
      durationInMs: getDurationInMs(logEvent, testEndTimeInMs),
      isByApplication: pageOfNavigation === undefined,
      isFailed: endTime === undefined || payload?.logEventStatus === LogEventStatus.Failed,
      page,
      requestDurationInMs:
        request === undefined ? undefined : getDurationInMs(request, testEndTimeInMs),
      startedAt: new Date(time).toISOString(),
    };
  });

/**
 * Get short results of test runs of HTML report for the journal: their durations, statuses and openings of pages.
 * @internal
 */
export const getTestResults = (
  fullTestRuns: readonly FullTestRun<TestMetaPlaceholder>[],
): readonly AiTestResult[] =>
  fullTestRuns.map(({endTimeInMs, filePath, logEvents, name, startTimeInMs, status}) => ({
    durationInMs: endTimeInMs - startTimeInMs,
    filePath,
    name,
    pageOpenings: getPageOpenings(logEvents, endTimeInMs),
    startedAt: new Date(startTimeInMs).toISOString(),
    status,
  }));
