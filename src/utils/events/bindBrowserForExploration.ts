import {ABSOLUTE_PATH_TO_PROJECT_ROOT_DIRECTORY, e2edEnvironment} from '../../constants/internal';
import {getPlaywrightPage} from '../../useContext';

import {generalLog} from '../generalLog';

import type {RunId} from '../../types/internal';

type Options = Readonly<{name: string; runId: RunId}>;

/**
 * Binds browser of completed test for exploration (in explore mode),
 * and waits until the test page is closed or the browser is disconnected
 * (or e2ed is stopped by a signal).
 * @internal
 */
export const bindBrowserForExploration = async ({name, runId}: Options): Promise<void> => {
  const page = getPlaywrightPage();
  const browser = page.context().browser();

  if (browser === null) {
    generalLog(`Cannot bind browser of test "${name}" for exploration: there is no browser`, {
      runId,
    });

    return;
  }

  const bindName = `${e2edEnvironment.E2ED_EXPLORE}-${runId}`;
  const {endpoint} = await browser.bind(bindName, {
    workspaceDir: ABSOLUTE_PATH_TO_PROJECT_ROOT_DIRECTORY,
  });

  generalLog(
    `Browser of test "${name}" is bound as "${bindName}" for exploration (attach to it with "playwright-cli attach ${bindName}"); the test will end when its page is closed (for example, by "playwright-cli tab-close") or e2ed is stopped`,
    {endpoint, runId},
  );

  await new Promise<void>((resolve) => {
    browser.once('disconnected', () => {
      resolve();
    });
    page.once('close', () => {
      resolve();
    });
  });

  generalLog(`Exploration of test "${name}" in browser bound as "${bindName}" is completed`, {
    runId,
  });
};
