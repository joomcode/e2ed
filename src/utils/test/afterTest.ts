import {TestRunStatus} from '../../constants/internal';
import {getClearPage} from '../../context/clearPage';

import {getTestRunEvent, registerEndTestRunEvent} from '../events';
import {generalLog, writeLogsToFile} from '../generalLog';

import type {EndTestRunEvent, UtcTimeInMs} from '../../types/internal';

import {test as playwrightTest} from '@playwright/test';

type Options = Omit<EndTestRunEvent, 'utcTimeInMs'>;

/**
 * Internal after test hook.
 * @internal
 */
export const afterTest = async (options: Options): Promise<void> => {
  const utcTimeInMs = Date.now() as UtcTimeInMs;
  const endTestRunEvent: EndTestRunEvent = {...options, utcTimeInMs};

  try {
    const clearPage = getClearPage();

    await clearPage?.();

    await registerEndTestRunEvent(endTestRunEvent);
  } catch (error) {
    generalLog('Caught an error when register end test run event', {endTestRunEvent, error});

    await writeLogsToFile();

    throw error;
  }

  const testRunEvent = getTestRunEvent(options.runId);

  if (testRunEvent.status === TestRunStatus.Skipped) {
    const {skipReason} = testRunEvent.options.meta as Readonly<Record<string, unknown>>;

    // The test function of a skipped test was not run, so it ends in Playwright as skipped
    // (with a `skip` annotation): Playwright does not retry it, and reporters get `skipped`.
    playwrightTest.skip(true, typeof skipReason === 'string' ? skipReason : undefined);
  }
};
