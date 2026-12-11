import {appendFileSync} from 'node:fs';

import {DEV_STAND_PREFIX} from './constants';

/**
 * Writes text to the log of the dev stand (synchronously, so the order of lines is kept).
 * @internal
 */
export const writeToLog = (logPath: string, text: string): void => {
  appendFileSync(logPath, text);
};

/**
 * Writes the own line of the dev stand (with time) to its log.
 * @internal
 */
export const writeLineToLog = (logPath: string, line: string): void => {
  writeToLog(logPath, `\n${DEV_STAND_PREFIX} ${new Date().toISOString()} ${line}\n`);
};
