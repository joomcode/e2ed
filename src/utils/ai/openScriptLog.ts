import {createWriteStream, mkdirSync, readdirSync, type WriteStream} from 'node:fs';
import {join} from 'node:path';

const numberLength = 2;

/**
 * Opens the log for the output of a run of the project script:
 * the next file `scripts/<number>-<name>.log` in the directory of AI pipeline run.
 * @internal
 */
export const openScriptLog = (runDirectory: string, scriptName: string): WriteStream => {
  const logsDirectory = join(runDirectory, 'scripts');

  mkdirSync(logsDirectory, {recursive: true});

  const number = String(readdirSync(logsDirectory).length + 1).padStart(numberLength, '0');

  // scripts may be run at the same time (with the same number), so the output is appended
  return createWriteStream(join(logsDirectory, `${number}-${scriptName}.log`), {flags: 'a'});
};
