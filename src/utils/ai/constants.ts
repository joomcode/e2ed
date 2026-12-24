/**
 * Regular expression for identifier of AI pipeline run (like `2026-12-03-3f9a1c2e`).
 * @internal
 */
export const AI_RUN_ID_REG_EXP = /^\d{4}-\d{2}-\d{2}-[\da-f]{8}$/;

/**
 * Name of directory with autotests in the project.
 * @internal
 */
export const AUTOTESTS_DIRECTORY_NAME = 'autotests';

/**
 * Names of AI pipeline run statuses.
 * @internal
 */
export const AI_RUN_STATUSES = ['finished', 'running', 'stopped', 'waitingForAnswer'] as const;

/**
 * Statuses of AI pipeline run, in which the run is unfinished (and can be continued).
 * @internal
 */
export const UNFINISHED_AI_RUN_STATUSES: readonly string[] = ['running', 'waitingForAnswer'];

/**
 * Name of the file with state of AI pipeline run.
 * @internal
 */
export const AI_STATE_FILE_NAME = 'state.json';

/**
 * Name of the document of AI pipeline, the base layer of which is the skill `playwright-cli` from Playwright.
 * @internal
 */
export const PLAYWRIGHT_CLI_DOCUMENT_NAME = 'playwright-cli';

/**
 * Name of the main document (playbook) of AI pipeline.
 * @internal
 */
export const MAIN_AI_DOCUMENT_NAME = 'e2ed-ai';

/**
 * Reason, printed by `e2ed-ai test` in explore mode, for a test to explore whose browser was not published
 * until the end of the run.
 * @internal
 */
export const NOT_PUBLISHED_AT_END_OF_RUN_REASON =
  'the test ended, but its browser was not published until the end of the run (for example, the worker of the test crashed)';

/**
 * Start of the message of the error, with which a test is stopped before a step for exploration
 * (`e2ed-ai test` recognizes stopped tests by it).
 * @internal
 */
export const STOPPED_BEFORE_STEP_MESSAGE_START = 'Test stopped before step ';
