import {statSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';

import {E2edError} from '../error';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';

const isDirectory = (path: string): boolean =>
  statSync(path, {throwIfNoEntry: false})?.isDirectory() === true;

/**
 * Get absolute path to the project directory (the directory with `autotests` directory),
 * searching it from the specified path upwards.
 * @internal
 */
export const getProjectDirectory = (startPath: string): string => {
  const absoluteStartPath = resolve(startPath);
  let currentPath = absoluteStartPath;

  for (;;) {
    if (basename(currentPath) === AUTOTESTS_DIRECTORY_NAME) {
      return dirname(currentPath);
    }

    if (isDirectory(join(currentPath, AUTOTESTS_DIRECTORY_NAME))) {
      return currentPath;
    }

    const parentPath = dirname(currentPath);

    if (parentPath === currentPath) {
      throw new E2edError(
        `Cannot find project directory (directory with "${AUTOTESTS_DIRECTORY_NAME}" directory) from "${absoluteStartPath}" upwards`,
      );
    }

    currentPath = parentPath;
  }
};
