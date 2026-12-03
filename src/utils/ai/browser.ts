import {spawn} from 'node:child_process';
import {join} from 'node:path';

import {E2edError} from '../error';

import {getAiRunDirectory} from './getAiRunDirectory';
import {getPlaywrightTestDirectory} from './getPlaywrightTestDirectory';
import {getProjectDirectory} from './getProjectDirectory';

/**
 * Subcommand `e2ed-ai browser <aiRunId> <playwright-cli arguments...>`: runs `playwright-cli` from Playwright of e2ed
 * in the directory of AI pipeline run (so its snapshots and other files are saved there).
 * @internal
 */
export const browser = (args: readonly string[]): Promise<number> => {
  const [aiRunId, ...cliArgs] = args;

  if (aiRunId === undefined || cliArgs.length === 0) {
    throw new E2edError(
      'Usage: e2ed-ai browser <aiRunId> <playwright-cli arguments...> (see "e2ed-ai help browser")',
    );
  }

  const runDirectory = getAiRunDirectory(getProjectDirectory(process.cwd()), aiRunId);
  const cliProcess = spawn(
    process.execPath,
    [join(getPlaywrightTestDirectory(), 'cli.js'), 'cli', ...cliArgs],
    {cwd: runDirectory, stdio: 'inherit'},
  );

  return new Promise((resolve, reject) => {
    cliProcess.on('error', reject);
    cliProcess.on('close', (exitCode) => resolve(exitCode ?? 1));
  });
};
