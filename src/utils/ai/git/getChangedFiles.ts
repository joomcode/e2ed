import {runGit} from './runGit';

const getPaths = (output: string): readonly string[] => output.split('\0').filter(Boolean);

/**
 * Get paths of new files (not tracked and not ignored by git) under the path specifications,
 * relative to the root of the repository. Nested repositories are skipped (their paths end with a slash).
 * @internal
 */
export const getNewFiles = (cwd: string, pathspecs: readonly string[]): readonly string[] =>
  getPaths(
    runGit(cwd, [
      'ls-files',
      '--others',
      '--exclude-standard',
      '--full-name',
      '-z',
      '--',
      ...pathspecs,
    ]),
  ).filter((path) => !path.endsWith('/'));

/**
 * Get paths of all files under the path specifications, changed relative to `HEAD` (with the new ones),
 * relative to the root of the repository.
 * @internal
 */
export const getChangedFiles = (cwd: string, pathspecs: readonly string[]): readonly string[] => [
  ...getPaths(
    runGit(cwd, ['diff', '--name-only', '--no-renames', '-z', 'HEAD', '--', ...pathspecs]),
  ),
  ...getNewFiles(cwd, pathspecs),
];
