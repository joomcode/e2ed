import {mkdirSync, rmdirSync} from 'node:fs';
import {dirname, join} from 'node:path';

// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {TMP_DIRECTORY_PATH} from '../../constants/paths';

import {getProjectRelativePath} from './getProjectRelativePath';

const checkIntervalInMs = 1_000;

/**
 * Creates directory, if it does not exist; returns `false`, if it already exists.
 */
const createDirectory = (path: string): boolean => {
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

/**
 * Waits until no other run of e2ed works in the project, and claims the project for the next run.
 * A run of e2ed works if and only if the directory `autotests/reports/tmp` exists (e2ed creates it at the start
 * and removes it at the end, or renames it after an error), so the claim is the creation of this directory:
 * only one of waiting runs gets it.
 * Returns function that releases the claim, if e2ed has not used it (did not start at all).
 * Throws the reason of the signal, if it is aborted before the claim.
 * @internal
 */
export const claimTmpDirectory = async (
  projectDirectory: string,
  signal: AbortSignal,
): Promise<() => void> => {
  const tmpDirectory = join(projectDirectory, TMP_DIRECTORY_PATH);
  let isWaiting = false;

  mkdirSync(dirname(tmpDirectory), {recursive: true});

  while (!createDirectory(tmpDirectory)) {
    if (!isWaiting) {
      isWaiting = true;

      process.stdout.write(
        `Another run of e2ed works in this project (the directory "${getProjectRelativePath(projectDirectory, tmpDirectory)}" exists): waiting for its end\n`,
      );
    }

    await new Promise((resolve) => {
      setTimeout(resolve, checkIntervalInMs);
    });

    signal.throwIfAborted();
  }

  return () => {
    try {
      // removes only an empty directory: the directory of a working run is never empty
      rmdirSync(tmpDirectory);
    } catch {}
  };
};
