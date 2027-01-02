/**
 * Result of one test in a tests run of AI pipeline run.
 */
export type AiTestResult = Readonly<{
  durationInMs: number;
  filePath: string;
  name: string;
  /**
   * Openings of pages in the order of time.
   */
  pageOpenings: readonly AiTestPageOpening[];
  startedAt: string;
  status: string;
}>;

/**
 * Opening of a page in a test: by `navigateToPage` or by the application itself (`assertPage`).
 */
export type AiTestPageOpening = Readonly<{
  /**
   * Time of the whole step: the page is opened, loaded and its URL is checked.
   */
  durationInMs: number;
  isByApplication: boolean;
  isFailed: boolean;
  /**
   * Name of the class of the page.
   */
  page: string;
  /**
   * Time of the request of the URL itself, until `DOMContentLoaded` or `load` (only for `navigateToPage`).
   */
  requestDurationInMs?: number | undefined;
  startedAt: string;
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
