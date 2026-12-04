import {collectResponses} from './collectResponses';

import type {
  FullTestRun,
  ResponseInTimeline,
  ResponsesTimelineOptions,
  TestMetaPlaceholder,
} from '../../types/internal';

const defaultBodyLength = 200;
const statusesInClass = 100;
const timeOfDayStart = 'YYYY-MM-DDT'.length;
const timeOfDayEnd = 'YYYY-MM-DDTHH:MM:SS.mmm'.length;
const idRegExp = /\b[\da-f]{24,}\b/gi;
const statusClassRegExp = /^[1-5]xx$/;

/**
 * Checks that status code matches the status filter: exact (`500`), class (`5xx`) or negation (`!200`).
 */
const isMatchStatus = (statusCode: number, status: string | undefined): boolean => {
  if (status === undefined) {
    return true;
  }

  if (statusClassRegExp.test(status)) {
    return Math.floor(statusCode / statusesInClass) === Number(status[0]);
  }

  if (status.startsWith('!')) {
    return String(statusCode) !== status.slice(1);
  }

  return String(statusCode) === status;
};

/**
 * Get time of day in UTC with milliseconds (like `12:34:56.789`).
 */
const getTime = (timeInMs: number): string =>
  new Date(timeInMs).toISOString().slice(timeOfDayStart, timeOfDayEnd);

/**
 * Get string trimmed to max length (with ellipsis, if it was trimmed).
 */
const trim = (text: string, maxLength: number): string =>
  text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;

/**
 * Get lines of summary: counts of responses grouped by status, source, URL and body (ids replaced by `<id>`).
 */
const getSummaryLines = (
  responses: readonly ResponseInTimeline[],
  bodyLength: number,
): readonly string[] => {
  const groups = new Map<string, {count: number; first: number; last: number}>();

  for (const {body, method, source, statusCode, timeInMs, url} of responses) {
    const key = [
      statusCode,
      source,
      `${method} ${url}`.trim().replace(idRegExp, '<id>'),
      trim(body.replace(idRegExp, '<id>'), bodyLength),
    ].join('\t');
    const group = groups.get(key) ?? {count: 0, first: timeInMs, last: timeInMs};

    group.count += 1;
    group.last = timeInMs;
    groups.set(key, group);
  }

  return [
    'count\ttime (UTC)\tstatus\tsource\tmethod and URL\tbody',
    ...[...groups]
      .sort(([, a], [, b]) => b.count - a.count)
      .map(([key, {count, first, last}]) => `${count}\t${getTime(first)}–${getTime(last)}\t${key}`),
  ];
};

/**
 * Get text timeline of HTTP responses of test runs (for example, from HTML report), one line per response
 * (time in UTC, status, duration, source, test run, attempt of request, method and URL, body),
 * or their summary (option `isSummary`); responses can be filtered by status, URL, source and file path of test.
 * Source `test`: requests of the test itself (`request`) and responses awaited by the test (`waitForResponse`);
 * source `page`: responses of the page, logged by project mappers.
 */
export const getResponsesTimeline = <TestMeta = TestMetaPlaceholder>(
  fullTestRuns: readonly FullTestRun<TestMeta>[],
  options: ResponsesTimelineOptions = {},
): string => {
  const {
    bodyLength = defaultBodyLength,
    filePath,
    isSummary = false,
    source,
    status,
    url,
  } = options;
  const responses = collectResponses(fullTestRuns).filter(
    (response) =>
      isMatchStatus(response.statusCode, status) &&
      (filePath === undefined || response.filePath.includes(filePath)) &&
      (source === undefined || response.source === source) &&
      (url === undefined || response.url.includes(url)),
  );

  if (responses.length === 0) {
    return 'No HTTP responses';
  }

  if (isSummary) {
    return getSummaryLines(responses, bodyLength).join('\n');
  }

  return [
    'time (UTC)\tstatus\tduration\tsource\ttest run\tattempt\tmethod and URL\tbody',
    ...responses.map((response) =>
      [
        getTime(response.timeInMs),
        response.statusCode,
        response.duration,
        response.source,
        `${response.filePath} (retry ${response.retryIndex})`,
        response.attempt,
        `${response.method} ${response.url}`.trim(),
        trim(response.body, bodyLength),
      ].join('\t'),
    ),
  ].join('\n');
};
