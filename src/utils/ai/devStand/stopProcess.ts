import {SOFT_STOP_TIMEOUT_IN_MS} from './constants';

import type {ChildProcess} from 'node:child_process';

/**
 * Stops the child process softly (`SIGTERM`, after the timeout `SIGKILL`) and waits for its exit.
 * @internal
 */
export const stopProcess = async (child: ChildProcess): Promise<void> => {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return;
  }

  const exitPromise = new Promise<void>((resolve) => {
    child.once('exit', () => resolve());
  });
  const killTimeout = setTimeout(() => child.kill('SIGKILL'), SOFT_STOP_TIMEOUT_IN_MS);

  child.kill('SIGTERM');

  await exitPromise;

  clearTimeout(killTimeout);
};
