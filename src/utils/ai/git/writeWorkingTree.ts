import {mkdirSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';

import {PROJECT_PATHSPECS} from './constants';
import {getChangedFiles} from './getChangedFiles';
import {getRepositoryDirectory} from './getRepositoryDirectory';
import {runGit} from './runGit';

type Return = Readonly<{
  /**
   * Environment variables of git commands that read the tree.
   */
  env: Readonly<Record<string, string>>;
  /**
   * Identifier of the tree.
   */
  tree: string;
}>;

/**
 * Saves the current files of the project (committed or not, with the new ones) as a git tree.
 * The repository is not changed: the new objects are written to the specified directory
 * (which is also used by the next trees), and the index is a temporary one.
 * @internal
 */
export const writeWorkingTree = (projectDirectory: string, dataDirectory: string): Return => {
  const objectsDirectory = join(dataDirectory, 'objects');
  const indexPath = join(dataDirectory, 'index');
  const repositoryObjectsDirectory = resolve(
    projectDirectory,
    runGit(projectDirectory, ['rev-parse', '--git-path', 'objects']).trimEnd(),
  );
  /* eslint-disable @typescript-eslint/naming-convention */
  const env = {
    GIT_ALTERNATE_OBJECT_DIRECTORIES: repositoryObjectsDirectory,
    GIT_INDEX_FILE: indexPath,
    GIT_OBJECT_DIRECTORY: objectsDirectory,
  };
  /* eslint-enable @typescript-eslint/naming-convention */
  const input = getChangedFiles(projectDirectory, PROJECT_PATHSPECS)
    .map((path) => `${path}\0`)
    .join('');

  mkdirSync(objectsDirectory, {recursive: true});

  try {
    runGit(projectDirectory, ['read-tree', 'HEAD'], {env});
    runGit(
      getRepositoryDirectory(projectDirectory),
      ['update-index', '--add', '--remove', '--replace', '-z', '--stdin'],
      {env, input},
    );

    return {env, tree: runGit(projectDirectory, ['write-tree'], {env}).trimEnd()};
  } finally {
    rmSync(indexPath, {force: true});
  }
};
