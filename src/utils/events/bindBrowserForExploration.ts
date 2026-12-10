import {
  ABSOLUTE_PATH_TO_PROJECT_ROOT_DIRECTORY,
  e2edEnvironment,
  type TestRunStatus,
} from '../../constants/internal';
import {getPlaywrightPage} from '../../useContext';

import {getRunErrorSummary} from '../ai';
import {generalLog} from '../generalLog';

import type {RunError, RunId} from '../../types/internal';

type Options = Readonly<{name: string; runError: RunError; runId: RunId; status: TestRunStatus}>;

/**
 * Logs the status of completed test (with the short summary of its error, if any),
 * binds its browser for exploration (in explore mode), waits until the test page is closed
 * or the browser is disconnected (or e2ed is stopped by a signal), then unbinds the browser
 * (the next tests of the worker use the same browser).
 * `e2ed-ai test` reads the status and the name of the bound browser from these log messages.
 * @internal
 */
export const bindBrowserForExploration = async ({
  name,
  runError,
  runId,
  status,
}: Options): Promise<void> => {
  const errorPart =
    runError === undefined
      ? ''
      : `; error of the test: ${JSON.stringify(getRunErrorSummary(String(runError)))}`;

  generalLog(`Test "${name}" ended with status "${status}" in explore mode${errorPart}`, {runId});

  const page = getPlaywrightPage();
  const browser = page.context().browser();

  if (browser === null) {
    generalLog(`Cannot bind browser of test "${name}" for exploration: there is no browser`, {
      runId,
    });

    return;
  }

  const bindName = `${e2edEnvironment.E2ED_EXPLORE}-${runId}`;
  let endpoint: string;

  try {
    ({endpoint} = await browser.bind(bindName, {
      workspaceDir: ABSOLUTE_PATH_TO_PROJECT_ROOT_DIRECTORY,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    generalLog(
      `Cannot bind browser of test "${name}" for exploration: ${JSON.stringify(message)}`,
      {runId},
    );

    return;
  }

  generalLog(
    `Browser of test "${name}" with status "${status}" is bound as "${bindName}" for exploration (attach to it with "playwright-cli attach ${bindName}"); the test will end when its page is closed (for example, by "playwright-cli tab-close") or e2ed is stopped`,
    {endpoint, runId},
  );

  try {
    await new Promise<void>((resolve) => {
      browser.once('disconnected', () => {
        resolve();
      });
      page.once('close', () => {
        resolve();
      });
    });
  } finally {
    // The browser is reused by the next tests of the worker, and it can be bound only once at a time.
    if (browser.isConnected()) {
      await browser.unbind();
    }
  }

  generalLog(`Exploration of test "${name}" in browser bound as "${bindName}" is completed`, {
    runId,
  });
};
