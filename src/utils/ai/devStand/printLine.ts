import {DEV_STAND_PREFIX} from './constants';

/**
 * Prints line of the dev stand to the output (to stderr, if it is an error).
 * @internal
 */
export const printLine = (line: string, isError = false): void => {
  (isError ? process.stderr : process.stdout).write(`${DEV_STAND_PREFIX} ${line}\n`);
};
