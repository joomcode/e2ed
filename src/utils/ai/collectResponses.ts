// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {BACKEND_RESPONSE_ERROR_LOG_MESSAGE} from '../../constants/log';

import type {
  FullTestRun,
  LogEvent,
  ResponseInTimeline,
  TestMetaPlaceholder,
} from '../../types/internal';

type Fields = Readonly<Record<string, unknown>>;

type TestRunContext = Readonly<{filePath: string; retryIndex: number}>;

const errorMessageRegExp = /^(\d+)\) with error on (.+)$/;

/**
 * Get fields of value, if it is an object.
 */
const getFields = (value: unknown): Fields | undefined =>
  value !== null && typeof value === 'object' ? (value as Fields) : undefined;

/**
 * Get string value (or empty string, if value is not a string or a number).
 */
const getString = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';

/**
 * Get JSON string of response body (empty string, if there is no body).
 */
const getBody = (body: unknown): string => (body === undefined ? '' : JSON.stringify(body));

/**
 * Get responses (with sources) from one log event (without its children).
 */
const getResponsesOfLogEvent = (
  {message, payload: logPayload, time}: LogEvent,
  context: TestRunContext,
): readonly ResponseInTimeline[] => {
  const payload = getFields(logPayload);
  const result: ResponseInTimeline[] = [];

  if (payload === undefined) {
    return result;
  }

  const response = getFields(payload['response']);

  if (response !== undefined && typeof response['completionTimeInMs'] === 'number') {
    const request = getFields(response['request']);

    result.push({
      ...context,
      attempt: getString(payload['retry']),
      body: getBody(response['responseBody']),
      duration: getString(response['duration']),
      method: getString(request?.['method']),
      source: 'test',
      statusCode: Number(response['statusCode']),
      timeInMs: response['completionTimeInMs'],
      url: getString(request?.['url']),
    });
  }

  const errorMatch = message.startsWith(BACKEND_RESPONSE_ERROR_LOG_MESSAGE)
    ? errorMessageRegExp.exec(message.slice(BACKEND_RESPONSE_ERROR_LOG_MESSAGE.length))
    : null;

  if (errorMatch !== null) {
    result.push({
      ...context,
      attempt: '',
      body: getBody(payload['responseBody']),
      duration: getString(payload['duration']),
      method: getString(getFields(payload['request'])?.['method']),
      source: 'page',
      statusCode: Number(errorMatch[1]),
      timeInMs: time,
      url: errorMatch[2] ?? '',
    });
  }

  for (const item of Array.isArray(payload['backendResponses'])
    ? payload['backendResponses']
    : []) {
    const fields = getFields(item);

    if (typeof fields?.['statusCode'] === 'number' && typeof fields['url'] === 'string') {
      result.push({
        ...context,
        attempt: '',
        body: getBody(fields['responseBody']),
        duration: getString(fields['duration']),
        method: getString(fields['method']),
        source: 'page',
        statusCode: fields['statusCode'],
        timeInMs: time,
        url: fields['url'],
      });
    }
  }

  return result;
};

/**
 * Get responses from log events (recursively, with children).
 */
const getResponsesOfLogEvents = (
  logEvents: readonly LogEvent[],
  context: TestRunContext,
): readonly ResponseInTimeline[] =>
  logEvents.flatMap((logEvent) => [
    ...getResponsesOfLogEvent(logEvent, context),
    ...getResponsesOfLogEvents(logEvent.children ?? [], context),
  ]);

const sameResponseIntervalInMs = 3_000;

/**
 * Collects HTTP responses from log events of test runs (sorted by time).
 * A response of the page, which is also a response of the test (same test run, status and URL
 * within 3 seconds), is taken once, as a response of the test.
 * @internal
 */
export const collectResponses = <TestMeta = TestMetaPlaceholder>(
  fullTestRuns: readonly FullTestRun<TestMeta>[],
): readonly ResponseInTimeline[] => {
  const responses = fullTestRuns.flatMap(({filePath, logEvents, retryIndex}) =>
    getResponsesOfLogEvents(logEvents, {filePath, retryIndex}),
  );
  const testResponses = responses.filter(({source}) => source === 'test');

  return responses
    .filter(
      (response) =>
        response.source === 'test' ||
        !testResponses.some(
          (testResponse) =>
            testResponse.filePath === response.filePath &&
            testResponse.retryIndex === response.retryIndex &&
            testResponse.statusCode === response.statusCode &&
            testResponse.url === response.url &&
            Math.abs(testResponse.timeInMs - response.timeInMs) < sameResponseIntervalInMs,
        ),
    )
    .sort((a, b) => a.timeInMs - b.timeInMs);
};
