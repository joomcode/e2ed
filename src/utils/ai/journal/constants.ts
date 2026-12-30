/**
 * Name of the file with the journal of AI pipeline run (one JSON object of event per line, append only).
 * @internal
 */
export const JOURNAL_FILE_NAME = 'events.jsonl';

/**
 * Name of the lock file of the processing of the journal (with pid of its process).
 * @internal
 */
export const JOURNAL_LOCK_FILE_NAME = 'journalProcessing.lock';

/**
 * Name of the file with the output of the last run of the project script that processes the journal.
 * @internal
 */
export const JOURNAL_PROCESSING_LOG_FILE_NAME = 'journalProcessing.log';

/**
 * Name of the file with the result of the last processing of the journal.
 * @internal
 */
export const JOURNAL_PROCESSING_RESULT_FILE_NAME = 'journalProcessing.json';

/**
 * Name of the project script that processes the journal (`autotests/scripts/processJournal.mjs`).
 * @internal
 */
export const PROCESS_JOURNAL_SCRIPT_NAME = 'processJournal';

/**
 * Interval between checks, whether the processing of the journal has ended, in commands that wait for it.
 * @internal
 */
export const PROCESSING_CHECK_INTERVAL_IN_MS = 100;

/**
 * Delay before each run of the project script: events are written in series, and one run processes all of them.
 * @internal
 */
export const PROCESSING_DELAY_IN_MS = 1_000;

/**
 * Timeout of one run of the project script.
 * @internal
 */
export const PROCESSING_TIMEOUT_IN_MS = 300_000;

/**
 * How long a command waits for the end of the processing of the journal
 * (less than 2 minutes, the default time limit of commands of agents).
 * @internal
 */
export const PROCESSING_WAITING_TIMEOUT_IN_MS = 100_000;

/**
 * Age of the lock file, after which it is left over (it is updated before each run of the project script).
 * @internal
 */
export const LOCK_TIMEOUT_IN_MS = 2 * PROCESSING_TIMEOUT_IN_MS;

/**
 * Age of the lock file without pid, after which it is left over (pid is written right after its creation).
 * @internal
 */
export const EMPTY_LOCK_TIMEOUT_IN_MS = 10_000;
