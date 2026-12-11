import {writeToLog} from './writeToLog';

import type {Readable} from 'node:stream';

/**
 * Writes the output stream of the server to the log, with the time at the beginning of each line.
 * @internal
 */
export const pipeToLog = (stream: Readable | null, logPath: string): void => {
  let rest = '';

  stream?.setEncoding('utf8');

  stream?.on('data', (chunk: string) => {
    const lines = (rest + chunk).split('\n');

    rest = lines.pop() ?? '';

    if (lines.length > 0) {
      const time = new Date().toISOString();

      writeToLog(logPath, lines.map((line) => `${time} ${line}\n`).join(''));
    }
  });

  stream?.on('end', () => {
    if (rest !== '') {
      writeToLog(logPath, `${new Date().toISOString()} ${rest}\n`);
    }
  });
};
