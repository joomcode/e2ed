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
  specPath: string;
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
