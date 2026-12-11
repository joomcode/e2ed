/**
 * Name of the log file of the dev stand in the directory of AI pipeline run.
 * @internal
 */
export const DEV_STAND_LOG_FILE_NAME = 'devStand.log';

/**
 * Name of the file with information about the dev stand (`DevStandInfo`) in the directory of AI pipeline run.
 * @internal
 */
export const DEV_STAND_INFO_FILE_NAME = 'devStand.json';

/**
 * Prefix of the lines of the dev stand in its output and in its log.
 * @internal
 */
export const DEV_STAND_PREFIX = '[devStand]';

/**
 * Minimal status of response with server error.
 * @internal
 */
export const SERVER_ERROR_STATUS = 500;

/**
 * Default interval between requests of a readiness check.
 * @internal
 */
export const DEFAULT_CHECK_INTERVAL_IN_MS = 500;

/**
 * Interval between checks that the parent process (the agent session that started the dev stand) is alive.
 * @internal
 */
export const PARENT_CHECK_INTERVAL_IN_MS = 5_000;

/**
 * Timeout of the release of the ports after the stop of a left over dev stand.
 * @internal
 */
export const PORTS_RELEASE_TIMEOUT_IN_MS = 30_000;

/**
 * Timeout of the soft stop of a process (by `SIGTERM`), after which it is killed (by `SIGKILL`).
 * @internal
 */
export const SOFT_STOP_TIMEOUT_IN_MS = 10_000;

/**
 * Signals that stop the dev stand.
 * @internal
 */
export const STOP_SIGNALS = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

/**
 * Statuses of AI pipeline run, in which its dev stand is left over (and can be stopped by another run).
 * @internal
 */
export const LEFT_OVER_STATUSES: readonly string[] = ['finished', 'stopped'];
