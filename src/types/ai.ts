import type {AiTestResult, AiTestsRun} from './aiTests';
import type {Brand} from './brand';

/**
 * Event of the journal of AI pipeline run: a line of the file `events.jsonl` in the directory of the run
 * (fields with value `undefined` are absent in the file).
 */
export type AiJournalEvent = AiJournalEventCommonFields & AiJournalEventData;

/**
 * Common fields of all events of the journal of AI pipeline run.
 */
export type AiJournalEventCommonFields = Readonly<{
  /**
   * Identifier of the agent session (of Claude Code or Codex) that ran the command, if it is known.
   */
  agentSessionId?: string | undefined;
  /**
   * Current phase of the pipeline (like `F5`), if it is set.
   */
  phase?: string | undefined;
  /**
   * Time of the event (ISO, UTC).
   */
  time: string;
}>;

/**
 * Own data of event of the journal of AI pipeline run; the field `event` is the name of the event.
 */
export type AiJournalEventData =
  | Readonly<{
      /**
       * Hash of the contents of all files of the project changed relative to `HEAD` (absent, if there is no git):
       * runs with the same hash are runs without changes of the code between them.
       */
      changesHash?: string | undefined;
      env: Readonly<Record<string, string>>;
      event: 'testsRunStarted';
      isExplore: boolean;
      number: number;
      origin?: string | undefined;
      stopBeforeStep?: string | undefined;
      testFileGlobs: readonly string[];
    }>
  | Readonly<{
      /**
       * What was not collected for the journal (like `result.patch` or `transcripts/<id of the agent session>`).
       */
      data: string;
      error: string;
      event: 'dataNotCollected';
    }>
  | Readonly<{
      action: string;
      event: 'stateChanged';
      field: string;
      /**
       * Previous value of fields `phase` and `status`.
       */
      previousValue?: unknown;
      value?: unknown;
    }>
  | Readonly<{
      args: readonly string[];
      command: string;
      durationInMs: number;
      error?: string | undefined;
      event: 'commandEnded';
      exitCode: number;
    }>
  | Readonly<{
      e2edVersion: string;
      event: 'runContinued' | 'runStarted';
      playwrightVersion: string;
      /**
       * Path to the snapshot of the start (`starts/<number>`), relative to the directory of the run.
       */
      snapshotPath?: string | undefined;
      specPath?: string | undefined;
      status: AiRunStatus;
    }>
  | Readonly<{
      endReason: string;
      event: 'journalProcessingFailed';
    }>
  | Readonly<{args: readonly string[]; command: string; event: 'commandStarted'}>
  | Readonly<{event: 'devStandLine'; isError: boolean; text: string}>
  | Readonly<{event: 'journalProcessingRecovered'}>
  | (AiTestsRun &
      Readonly<{
        event: 'testsRunEnded';
        /**
         * Lines of the summary of the tests run: end reason, errors of tests, errors and warnings of the pack.
         */
        summary: readonly string[];
        /**
         * All test runs of the HTML report.
         */
        tests: readonly AiTestResult[];
        /**
         * Time from the start of e2ed to the start of the first test (absent, if there were no tests).
         */
        timeToFirstTestInMs?: number | undefined;
      }>);

/**
 * Identifier of AI pipeline run like `2026-12-03-3f9a1c2e` (start date in UTC and 8 random hex digits).
 */
export type AiRunId = Brand<string, 'AiRunId'>;

/**
 * Status of AI pipeline run.
 */
export type AiRunStatus = 'finished' | 'running' | 'stopped' | 'waitingForAnswer';

/**
 * Result of the last processing of the journal of AI pipeline run by the project script `processJournal.mjs`
 * (`journalProcessing.json` in the directory of the run).
 * @internal
 */
export type AiJournalProcessingResult = Readonly<{
  /**
   * How the script ended (like `exit code 1`).
   */
  endReason: string;
  endedAt: string;
  isSucceeded: boolean;
  startedAt: string;
}>;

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
 * HTTP response from log events of test run in HTML report (an item of the timeline of responses).
 * Source `test`: requests of the test itself (`request`) and responses awaited by the test (`waitForResponse`);
 * source `page`: responses of the page, logged by project mappers (`mapBackendResponseToLog`,
 * `mapBackendResponseErrorToLog`).
 * @internal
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
