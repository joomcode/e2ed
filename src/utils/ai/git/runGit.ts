import {execFileSync} from 'node:child_process';

import {GIT_ENV} from './constants';

/**
 * Runs git command (read-only) in the specified directory and returns its output; throws, if the command failed.
 * @internal
 */
export const runGit = (cwd: string, args: readonly string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {...process.env, ...GIT_ENV},
    maxBuffer: Number.POSITIVE_INFINITY,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
