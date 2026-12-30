import {spawnSync} from 'node:child_process';
import {closeSync, openSync, renameSync} from 'node:fs';

import {AUTOTESTS_DIRECTORY_NAME} from '../constants';

import {GIT_ENV} from './constants';
import {getNewFiles} from './getChangedFiles';
import {getRepositoryDirectory} from './getRepositoryDirectory';

type Options = Readonly<{
  /**
   * Commit, relative to which the changes are shown (committed after it and not committed ones).
   */
  baseCommit: string;
  /**
   * `true`, if the patch should have the content of binary files (images and the like), not only their names.
   */
  isBinary: boolean;
  patchPath: string;
  projectDirectory: string;
}>;

/**
 * Exit code of `git diff --no-index`, if the files are different.
 */
const differentFilesExitCode = 1;

/**
 * Files of the project without its reports (which are usually ignored by git anyway).
 */
const pathspecs = ['.', `:(exclude)${AUTOTESTS_DIRECTORY_NAME}/reports`];

/**
 * Writes patch (for `git apply`) with all changes of the project relative to the base commit, with the new files.
 * The index and the working copy are not touched; the settings of git of the user do not affect the format.
 * @internal
 */
export const writeChangesPatch = ({
  baseCommit,
  isBinary,
  patchPath,
  projectDirectory,
}: Options): void => {
  const repositoryDirectory = getRepositoryDirectory(projectDirectory);
  const newFiles = getNewFiles(projectDirectory, pathspecs);
  const temporaryPatchPath = `${patchPath}.tmp`;
  const patch = openSync(temporaryPatchPath, 'w');

  const writeDiff = (cwd: string, args: readonly string[], maxExitCode: number): void => {
    const {error, status, stderr} = spawnSync(
      'git',
      [
        'diff',
        '--no-color',
        '--no-ext-diff',
        '--no-textconv',
        '--src-prefix=a/',
        '--dst-prefix=b/',
        ...(isBinary ? ['--binary'] : []),
        ...args,
      ],
      {
        cwd,
        encoding: 'utf8',
        env: {...process.env, ...GIT_ENV},
        stdio: ['ignore', patch, 'pipe'],
        windowsHide: true,
      },
    );

    if (error !== undefined) {
      throw error;
    }

    if (status === null || status > maxExitCode) {
      throw new Error(`git diff ended with exit code ${String(status)}: ${stderr}`);
    }
  };

  try {
    writeDiff(projectDirectory, [baseCommit, '--', ...pathspecs], 0);

    for (const newFile of newFiles) {
      writeDiff(
        repositoryDirectory,
        ['--no-index', '--', '/dev/null', newFile],
        differentFilesExitCode,
      );
    }
  } finally {
    closeSync(patch);
  }

  renameSync(temporaryPatchPath, patchPath);
};
