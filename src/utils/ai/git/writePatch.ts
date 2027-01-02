import {spawnSync} from 'node:child_process';
import {closeSync, openSync, renameSync} from 'node:fs';

import {GIT_ENV} from './constants';

type DiffOptions = Readonly<{
  /**
   * Arguments of `git diff`.
   */
  args: readonly string[];
  cwd: string;
  env?: Readonly<Record<string, string>>;
  /**
   * Maximum exit code of the successful command.
   */
  maxExitCode?: number;
}>;

/**
 * Adds the output of `git diff` to the patch; throws, if the command failed.
 */
type AddDiff = (options: DiffOptions) => void;

type Options = Readonly<{
  /**
   * `true`, if the patch should have the content of binary files (images and the like), not only their names.
   */
  isBinary: boolean;
  patchPath: string;
}>;

/**
 * Writes patch from the outputs of `git diff` atomically (through temporary file).
 * The settings of git of the user do not affect the format.
 * @internal
 */
export const writePatch = (
  {isBinary, patchPath}: Options,
  addDiffs: (addDiff: AddDiff) => void,
): void => {
  const temporaryPatchPath = `${patchPath}.tmp`;
  const patch = openSync(temporaryPatchPath, 'w');

  const addDiff: AddDiff = ({args, cwd, env, maxExitCode = 0}) => {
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
        env: {...process.env, ...GIT_ENV, ...env},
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
    addDiffs(addDiff);
  } finally {
    closeSync(patch);
  }

  renameSync(temporaryPatchPath, patchPath);
};
