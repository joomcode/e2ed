import {execFileSync} from 'node:child_process';

import {GIT_ENV} from './constants';

type Options = Readonly<{
  /**
   * Additional environment variables of the command.
   */
  env?: Readonly<Record<string, string>>;
  /**
   * Standard input of the command.
   */
  input?: string;
}>;

/**
 * Runs git command in the specified directory and returns its output; throws, if the command failed.
 * The command should not change the repository.
 * @internal
 */
export const runGit = (
  cwd: string,
  args: readonly string[],
  {env, input = ''}: Options = {},
): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {...process.env, ...GIT_ENV, ...env},
    input,
    maxBuffer: Number.POSITIVE_INFINITY,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
