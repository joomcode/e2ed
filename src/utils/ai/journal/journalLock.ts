import {existsSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {isProcessAlive} from '../isProcessAlive';

import {EMPTY_LOCK_TIMEOUT_IN_MS, JOURNAL_LOCK_FILE_NAME, LOCK_TIMEOUT_IN_MS} from './constants';

/**
 * Creates the lock file; returns `false`, if it already exists.
 */
const createLock = (lockPath: string): boolean => {
  try {
    writeFileSync(lockPath, '', {flag: 'wx'});

    return true;
  } catch (error) {
    if ((error as {code?: unknown}).code === 'EEXIST') {
      return false;
    }

    throw error;
  }
};

/**
 * Returns `true`, if the process that created the lock file is gone (or hangs).
 */
const getIsLeftOver = (lockPath: string): boolean => {
  try {
    const ageInMs = Date.now() - statSync(lockPath).mtimeMs;
    const pid = Number(readFileSync(lockPath, 'utf8'));

    if (pid === 0) {
      return ageInMs > EMPTY_LOCK_TIMEOUT_IN_MS;
    }

    return ageInMs > LOCK_TIMEOUT_IN_MS || !isProcessAlive(pid);
  } catch {
    return false;
  }
};

/**
 * Returns `true`, if the journal is being processed now.
 * @internal
 */
export const getIsJournalLocked = (runDirectory: string): boolean =>
  existsSync(join(runDirectory, JOURNAL_LOCK_FILE_NAME));

/**
 * Takes the lock of the processing of the journal; returns `false`, if another process holds it.
 * @internal
 */
export const takeJournalLock = (runDirectory: string): boolean => {
  const lockPath = join(runDirectory, JOURNAL_LOCK_FILE_NAME);

  if (createLock(lockPath)) {
    return true;
  }

  if (!getIsLeftOver(lockPath)) {
    return false;
  }

  rmSync(lockPath, {force: true});

  return createLock(lockPath);
};

/**
 * Writes pid of the process that holds the lock (and updates the time of the lock).
 * @internal
 */
export const updateJournalLock = (runDirectory: string, pid: number): void =>
  writeFileSync(join(runDirectory, JOURNAL_LOCK_FILE_NAME), String(pid));

/**
 * Releases the lock of the processing of the journal.
 * @internal
 */
export const releaseJournalLock = (runDirectory: string): void =>
  rmSync(join(runDirectory, JOURNAL_LOCK_FILE_NAME), {force: true});
