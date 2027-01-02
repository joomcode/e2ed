import {rmSync, statSync} from 'node:fs';
import {join} from 'node:path';

import {AI_STATE_FILE_NAME} from './constants';
import {createLockFile} from './createLockFile';

const checkIntervalInMs = 5;

/**
 * Age of the lock file, after which it is left over: its process was killed (the lock is held for about a millisecond).
 */
const lockTimeoutInMs = 5_000;

/**
 * Stops the process for the specified time (without loading the processor).
 */
const sleep = (timeoutInMs: number): void => {
  Atomics.wait(
    new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)),
    0,
    0,
    timeoutInMs,
  );
};

const getIsLeftOver = (lockPath: string): boolean => {
  try {
    return Date.now() - statSync(lockPath).mtimeMs > lockTimeoutInMs;
  } catch {
    // the lock is already released
    return false;
  }
};

/**
 * Runs the synchronous action while no other process changes the state of AI pipeline run
 * (for reading and writing of the state as a whole), and returns its result.
 * @internal
 */
export const withAiStateLock = <Result>(runDirectory: string, action: () => Result): Result => {
  const lockPath = join(runDirectory, `${AI_STATE_FILE_NAME}.lock`);

  while (!createLockFile(lockPath)) {
    if (getIsLeftOver(lockPath)) {
      rmSync(lockPath, {force: true});
    } else {
      sleep(checkIntervalInMs);
    }
  }

  try {
    return action();
  } finally {
    rmSync(lockPath, {force: true});
  }
};
