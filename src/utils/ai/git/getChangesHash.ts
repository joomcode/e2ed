import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {PROJECT_PATHSPECS} from './constants';
import {getChangedFiles} from './getChangedFiles';
import {getRepositoryDirectory} from './getRepositoryDirectory';

/**
 * Get hash of the paths and the contents of all files of the project, changed relative to `HEAD` (with the new ones);
 * `undefined`, if it cannot be calculated (for example, there is no git).
 * @internal
 */
export const getChangesHash = (projectDirectory: string): string | undefined => {
  try {
    const hash = createHash('sha256');
    const repositoryDirectory = getRepositoryDirectory(projectDirectory);

    for (const path of [...getChangedFiles(projectDirectory, PROJECT_PATHSPECS)].sort()) {
      const filePath = join(repositoryDirectory, path);

      hash.update(`${path}\0`);
      hash.update(existsSync(filePath) ? readFileSync(filePath) : 'deleted');
      hash.update('\0');
    }

    return hash.digest('hex');
  } catch {
    return undefined;
  }
};
