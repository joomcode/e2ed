import {writeFileSync} from 'node:fs';

/**
 * Creates empty lock file; returns `false`, if it already exists.
 * Only one of several processes can create it.
 * @internal
 */
export const createLockFile = (lockPath: string): boolean => {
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
