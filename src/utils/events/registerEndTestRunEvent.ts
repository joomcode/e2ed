import {isLocalRun} from '../../configurator';
import {IS_DEBUG, IS_EXPLORE, TestRunStatus} from '../../constants/internal';
import {getApiStatistics} from '../../context/apiStatistics';
import {getPlaywrightPage} from '../../useContext';

import {cloneWithoutLogEvents} from '../clone';
import {getRunErrorFromError} from '../error';
import {writeApiStatistics, writeCompletedTestRun, writeTestRunToJsonFile} from '../fs';
import {generalLog, writeLogsToFile} from '../generalLog';
import {setReadonlyProperty} from '../object';
import {getUserlandHooks} from '../userland';

import {bindBrowserForExploration} from './bindBrowserForExploration';
import {calculateTestRunStatus} from './calculateTestRunStatus';
import {getRegroupedSteps} from './getRegroupedSteps';
import {getTestRunEvent} from './getTestRunEvent';
import {logEndTestRunEvent} from './logEndTestRunEvent';
import {writeFullMocksIfNeeded} from './writeFullMocksIfNeeded';

import type {EndTestRunEvent, FullTestRun, RunHash, TestRun} from '../../types/internal';

/**
 * Registers end test run event (for report) after test closing.
 * @internal
 */
// eslint-disable-next-line max-statements
export const registerEndTestRunEvent = async (endTestRunEvent: EndTestRunEvent): Promise<void> => {
  const {runId} = endTestRunEvent;
  const testRunEvent = getTestRunEvent(runId);

  const {
    filePath,
    name,
    options,
    outputDirectoryName,
    retryIndex,
    runLabel,
    status: originalStatus,
    utcTimeInMs: startTimeInMs,
  } = testRunEvent;

  if (originalStatus !== TestRunStatus.Unknown && originalStatus !== TestRunStatus.Skipped) {
    generalLog(`Try to end test run event, but it is already ended with status ${originalStatus}`, {
      endTestRunEvent,
      testRunEvent: cloneWithoutLogEvents(testRunEvent),
    });

    return;
  }

  const {hasRunError, unknownRunError, utcTimeInMs: endTimeInMs} = endTestRunEvent;

  const status = calculateTestRunStatus({endTestRunEvent, testRunEvent});

  await writeFullMocksIfNeeded(status, testRunEvent);

  setReadonlyProperty(testRunEvent, 'status', status);

  const runError = hasRunError ? getRunErrorFromError(unknownRunError) : undefined;

  // The key order of this object is part of the HTML report format:
  // `status` must be the last key (see comment for `fullTestRun` below).
  const testRun: TestRun = {
    endTimeInMs,
    filePath,
    logEvents: getRegroupedSteps(testRunEvent),
    name,
    options,
    outputDirectoryName,
    retryIndex,
    runError,
    runId,
    runLabel,
    startTimeInMs,
    status,
  };

  const {getMainTestRunParams, getTestRunHash} = getUserlandHooks();

  const mainParams = getMainTestRunParams(testRun);
  const runHash = getTestRunHash(testRun).replaceAll('#', '') as RunHash;

  // The key order of `fullTestRun` is part of the HTML report format: `mainParams` must be
  // the first key, and `status` (from `testRun`) must be the last one (both are strings).
  // So in the JSON data of HTML report, test runs are always separated by `"},{"mainParams":"`,
  // and `readJsonDataFromHtmlReport` relies on this separator to read large reports by parts
  // (including old reports). Do not change this key order.
  const fullTestRun: FullTestRun = {mainParams, runHash, ...testRun};

  await writeCompletedTestRun({filePath, name, options, status});
  await logEndTestRunEvent(fullTestRun);

  const apiStatistics = getApiStatistics();

  await writeApiStatistics(apiStatistics);
  await writeTestRunToJsonFile(fullTestRun);
  await writeLogsToFile();

  if (IS_DEBUG && isLocalRun) {
    await getPlaywrightPage().pause();
  }

  if (IS_EXPLORE && isLocalRun && status !== TestRunStatus.Skipped) {
    await bindBrowserForExploration({name, runError, runId, status});
  }
};
