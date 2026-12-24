import type {Brand} from './brand';

/**
 * Identifier of AI pipeline run like `2026-12-03-3f9a1c2e` (start date in UTC and 8 random hex digits).
 */
export type AiRunId = Brand<string, 'AiRunId'>;

/**
 * Status of AI pipeline run.
 */
export type AiRunStatus = 'finished' | 'running' | 'stopped' | 'waitingForAnswer';

/**
 * State of AI pipeline run (`state.json` in the directory of the run).
 * Fields of `AiStateManagedFields` are managed by `e2ed-ai` itself,
 * `phase` and `status` are set by pipeline (with validation),
 * any other fields are set by pipeline freely (for example, answers of human).
 */
export type AiState = AiStateManagedFields &
  Readonly<Record<string, unknown>> &
  Readonly<{phase?: string; status: AiRunStatus}>;

/**
 * Fields of AI pipeline run state, managed by `e2ed-ai` itself (they cannot be set by `e2ed-ai state`).
 */
export type AiStateManagedFields = Readonly<{
  aiRunId: AiRunId;
  createdAt: string;
  e2edVersion: string;
  playwrightVersion: string;
  /**
   * Path to the spec of the run of AI pipeline (absent, if the run is outside the pipeline).
   */
  specPath?: string | undefined;
  testsRuns: readonly AiTestsRun[];
  updatedAt: string;
}>;

/**
 * Data of one tests run (one e2ed run) of AI pipeline run.
 */
export type AiTestsRun = Readonly<{
  directory: string;
  durationInMs: number;
  endedAt: string;
  exitCode: number | null;
  isExplore: boolean;
  number: number;
  startedAt: string;
  statusCounts: Readonly<Record<string, number>>;
  testFileGlobs: readonly string[];
}>;

/**
 * HTTP response from log events of test run in HTML report (an item of the timeline of responses).
 * Source `test`: requests of the test itself (`request`) and responses awaited by the test (`waitForResponse`);
 * source `page`: responses of the page, logged by project mappers (`mapBackendResponseToLog`,
 * `mapBackendResponseErrorToLog`).
 */
export type ResponseInTimeline = Readonly<{
  attempt: string;
  body: string;
  duration: string;
  filePath: string;
  method: string;
  retryIndex: number;
  source: ResponseInTimelineSource;
  statusCode: number;
  timeInMs: number;
  url: string;
}>;

/**
 * Source of HTTP response in the timeline of responses.
 */
export type ResponseInTimelineSource = 'page' | 'test';

/**
 * Options of the timeline of HTTP responses of test runs.
 */
export type ResponsesTimelineOptions = Readonly<{
  /**
   * Maximum length of response body in a line (200 by default).
   */
  bodyLength?: number;
  /**
   * Only responses of test runs with file path containing this substring.
   */
  filePath?: string;
  /**
   * Counts of responses grouped by status, source, URL and body instead of the timeline.
   */
  isSummary?: boolean;
  /**
   * Only responses from this source.
   */
  source?: ResponseInTimelineSource;
  /**
   * Only responses with this status: exact (`500`), class (`5xx`) or negation (`!200`).
   */
  status?: string;
  /**
   * Only responses with URL containing this substring.
   */
  url?: string;
}>;
