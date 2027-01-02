import {mkdirSync} from 'node:fs';

/**
 * Creates directory in an existing one; returns `false`, if it already exists.
 * Only one of several processes can create it.
 * @internal
 */
export const createDirectory = (path: string): boolean => {
  try {
    mkdirSync(path);

    return true;
  } catch (error) {
    if ((error as {code?: unknown}).code === 'EEXIST') {
      return false;
    }

    throw error;
  }
};
