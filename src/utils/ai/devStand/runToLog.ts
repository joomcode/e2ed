import {spawn} from 'node:child_process';
import {closeSync, openSync} from 'node:fs';

import {printLine} from './printLine';
import {writeLineToLog} from './writeToLog';

import type {DevStandRunToLog, DevStandState} from '../../../types/internal';

/**
 * Get function that runs commands of repair with output right to the log file
 * (so they do not depend on the process of the dev stand and are never interrupted by its stop).
 * @internal
 */
export const getRunToLog =
  (state: DevStandState): DevStandRunToLog =>
  async (command, args, {shell} = {}) => {
    if (state.stopReason !== undefined) {
      return false;
    }

    const commandLine = [command, ...args].join(' ');
    const fd = openSync(state.logPath, 'a');

    printLine(state, `repair: ${commandLine} (output in the log)`);
    writeLineToLog(state.logPath, `repair: ${commandLine}`);

    const commandPromise = new Promise<boolean>((resolve) => {
      const child = spawn(command, args, {
        cwd: state.options.cwd,
        shell,
        stdio: ['ignore', fd, fd],
        windowsHide: true,
      });

      child.once('error', (error) => {
        writeLineToLog(state.logPath, `repair: ${commandLine} did not start: ${error.message}`);
        resolve(false);
      });
      child.once('close', (exitCode) => resolve(exitCode === 0));
    }).finally(() => closeSync(fd));

    // eslint-disable-next-line no-param-reassign
    state.repairCommand = commandPromise;

    const isSucceeded = await commandPromise;

    // eslint-disable-next-line no-param-reassign
    state.repairCommand = undefined;
    writeLineToLog(state.logPath, `repair: ${commandLine} ${isSucceeded ? 'succeeded' : 'failed'}`);

    return isSucceeded;
  };
