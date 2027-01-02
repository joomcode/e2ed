import {spawn} from 'node:child_process';
import {closeSync, openSync} from 'node:fs';
import {basename, join} from 'node:path';

import {getProjectDirectory} from '../getProjectDirectory';
import {getProjectScriptPath} from '../getProjectScriptPath';

import {
  JOURNAL_PROCESSING_LOG_FILE_NAME,
  PROCESS_JOURNAL_SCRIPT_NAME,
  PROCESSING_TIMEOUT_IN_MS,
} from './constants';

/**
 * Runs the project script `processJournal.mjs` once, with output to the log file (only of the last run);
 * returns `undefined` on success, or the description of the failure.
 * @internal
 */
export const runProcessJournalScript = async (
  runDirectory: string,
): Promise<string | undefined> => {
  const projectDirectory = getProjectDirectory(runDirectory);
  const scriptPath = getProjectScriptPath(projectDirectory, PROCESS_JOURNAL_SCRIPT_NAME);
  const log = openSync(join(runDirectory, JOURNAL_PROCESSING_LOG_FILE_NAME), 'w');

  try {
    const failure = await new Promise<string | undefined>((resolve) => {
      const child = spawn(process.execPath, [scriptPath, basename(runDirectory)], {
        cwd: projectDirectory,
        stdio: ['ignore', log, log],
        timeout: PROCESSING_TIMEOUT_IN_MS,
        windowsHide: true,
      });

      child.once('error', (error) => resolve(`the script did not start: ${error.message}`));
      child.once('close', (exitCode, signal) => {
        if (exitCode === 0) {
          resolve(undefined);
        } else {
          resolve(exitCode === null ? `signal ${String(signal)}` : `exit code ${exitCode}`);
        }
      });
    });

    return failure;
  } finally {
    closeSync(log);
  }
};
