import type {AiRunStatus} from './ai';
import type {AiAgentsMetrics} from './aiAgentsMetrics';

/**
 * Metrics of AI pipeline run (`metrics.json` in the directory of the run): they are calculated from its journal and
 * its transcripts. A section is absent, if it cannot be calculated.
 * @internal
 */
export type AiRunMetrics = Readonly<{
  /**
   * Work of the agents by the transcripts.
   */
  agents?: AiAgentsMetrics | undefined;
  /**
   * Changes of the code by the patches.
   */
  changes?: AiChangesMetrics | undefined;
  commands?: AiCommandsMetrics | undefined;
  devStand?: AiDevStandMetrics | undefined;
  /**
   * Openings of pages in all tests runs (`navigateToPage` and `assertPage`), the slowest pages are the first.
   */
  pages?: readonly AiPageMetrics[] | undefined;
  quality?: AiQualityMetrics | undefined;
  run: AiRunDescription;
  /**
   * Tests of the scenarios with their last results.
   */
  tests?: readonly AiTestMetrics[] | undefined;
  testsRuns?: AiTestsRunsMetrics | undefined;
  time: AiTimeMetrics;
}>;

/**
 * Description of AI pipeline run in its metrics.
 * @internal
 */
export type AiRunDescription = Readonly<{
  aiRunId: string;
  e2edVersion: string;
  /**
   * `true`, if the run is ended, so the metrics will not change.
   */
  isEnded: boolean;
  /**
   * Time when the metrics are calculated.
   */
  metricsTime: string;
  playwrightVersion: string;
  specPath: string | undefined;
  /**
   * Number of starts and continuations of the run.
   */
  startsCount: number;
  status: AiRunStatus;
}>;

/**
 * Time of AI pipeline run.
 * @internal
 */
export type AiTimeMetrics = Readonly<{
  endedAt: string;
  /**
   * Time without work before continuations of the run (when its session was closed).
   */
  pausesInMs: number;
  /**
   * Visits of phases in the order of time (a phase may be visited several times).
   */
  phases: readonly AiPhaseVisit[];
  startedAt: string;
  totalInMs: number;
  waitingForHumanInMs: number;
  /**
   * Total time without waiting for a human and pauses.
   */
  workInMs: number;
}>;

/**
 * One visit of a phase of AI pipeline run.
 * @internal
 */
export type AiPhaseVisit = Readonly<{
  endedAt: string;
  /**
   * Phase (`start` before the first phase is set).
   */
  phase: string;
  startedAt: string;
  /**
   * Time without waiting for a human and pauses.
   */
  workInMs: number;
}>;

/**
 * Tests runs of AI pipeline run.
 * @internal
 */
export type AiTestsRunsMetrics = Readonly<{
  /**
   * Budget of runs, if a human changed the default one.
   */
  changedBudget: number | undefined;
  count: number;
  durationInMs: number;
  exploreCount: number;
  /**
   * Number of not explore runs, in which something failed.
   */
  failedCount: number;
  /**
   * The biggest number of failed not explore runs in a row.
   */
  maxFailedInRow: number;
  runs: readonly AiTestsRunMetrics[];
  /**
   * Number of runs without changes of the code since the previous run.
   */
  runsWithoutChangesCount: number;
}>;

/**
 * One tests run in the metrics of AI pipeline run.
 * @internal
 */
export type AiTestsRunMetrics = Readonly<{
  durationInMs: number;
  exitCode: number | null;
  isExplore: boolean;
  /**
   * `true`, if the code was not changed since the previous run (absent, if this is not known).
   */
  isWithoutChanges: boolean | undefined;
  number: number;
  packErrorsCount: number;
  phase: string | undefined;
  statusCounts: Readonly<Record<string, number>>;
  testFilesCount: number;
  timeToFirstTestInMs: number | undefined;
}>;

/**
 * Test of a scenario in the metrics of AI pipeline run.
 * @internal
 */
export type AiTestMetrics = Readonly<{
  failedCount: number;
  lastStatus: string | undefined;
  maxDurationInMs: number | undefined;
  medianDurationInMs: number | undefined;
  /**
   * Number of not explore runs of the test (the other fields are also about these runs).
   */
  runsCount: number;
  scenario: string | undefined;
  testIdentifier: string | undefined;
  testPath: string;
}>;

/**
 * Openings of one page in all tests runs of AI pipeline run.
 * @internal
 */
export type AiPageMetrics = Readonly<{
  count: number;
  failedCount: number;
  /**
   * The first opening in the run (it may include the compilation of the page on the dev stand).
   */
  firstDurationInMs: number;
  isByApplication: boolean;
  maxDurationInMs: number;
  /**
   * Medians of all openings except the first one.
   */
  nextMedianDurationInMs: number | undefined;
  nextMedianRequestDurationInMs: number | undefined;
  page: string;
}>;

/**
 * Dev stand of AI pipeline run.
 * @internal
 */
export type AiDevStandMetrics = Readonly<{
  failedAttemptsCount: number;
  repairsCount: number;
  startsCount: number;
  /**
   * Time from each start to readiness (only for successful starts).
   */
  timesToReadyInMs: readonly number[];
  unexpectedExitsCount: number;
  /**
   * `true`, if the run used the dev stand of another run.
   */
  usedOtherDevStand: boolean;
}>;

/**
 * Commands `e2ed-ai` of AI pipeline run, by names of commands and of project scripts.
 * @internal
 */
export type AiCommandsMetrics = Readonly<{
  commands: Readonly<Record<string, AiCommandMetrics>>;
  /**
   * Project scripts run by `e2ed-ai script` (the dev stand is in its own section).
   */
  scripts: Readonly<Record<string, AiCommandMetrics>>;
}>;

/**
 * Calls of one command.
 * @internal
 */
export type AiCommandMetrics = Readonly<{
  count: number;
  durationInMs: number;
  /**
   * Number of calls with a nonzero exit code.
   */
  failedCount: number;
  maxDurationInMs: number;
}>;

/**
 * Changes of the code in AI pipeline run.
 * @internal
 */
export type AiChangesMetrics = Readonly<{
  /**
   * Changes made since the start of the first review (by the patches of phases).
   */
  afterReviewStart: AiPatchMetrics;
  /**
   * Changes by the patches of phases, in the order of time.
   */
  byPatches: readonly (AiPatchMetrics & Readonly<{patch: string; phase: string}>)[];
  /**
   * All changes of the run.
   */
  result: AiPatchMetrics;
}>;

/**
 * Size of the changes.
 * @internal
 */
export type AiPatchMetrics = Readonly<{addedLines: number; files: number; removedLines: number}>;

/**
 * Signs of problems in the work of AI pipeline run.
 * @internal
 */
export type AiQualityMetrics = Readonly<{
  baselineFastLintErrorsCount: number;
  baselineLintErrorsCount: number;
  excludedScenariosCount: number;
  journalProcessingFailuresCount: number;
  notCollectedData: readonly string[];
  observationsCount: number;
  /**
   * How many times the run stopped and waited for an answer of a human.
   */
  questionsCount: number;
  rejectedFindingsCount: number;
}>;
