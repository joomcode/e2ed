import {getFullPackConfig} from '../config';
import {getExitCode} from '../exit';
import {isUiMode} from '../uiMode';

import {assertThatTestNamesAndFilePathsAreUnique} from './assertThatTestNamesAndFilePathsAreUnique';
import {getFailedTestsMainParams} from './getFailedTestsMainParams';
import {getReportErrors} from './getReportErrors';
import {getRetries} from './getRetries';
import {getSummaryPackResults} from './getSummaryPackResults';
import {getTotalApiStatistics} from './getTotalApiStatistics';
import {unificateRunHashes} from './unificateRunHashes';

import type {FullEventsData, ReportData} from '../../types/internal';

/**
 * Collect complete report data from all sources.
 * @internal
 */
export const collectReportData = async ({
  apiStatisticsOfTests,
  codeReport,
  endE2edReason,
  endTimeInMs,
  fullTestRuns,
  notIncludedInPackTests,
  startInfo,
}: FullEventsData): Promise<ReportData> => {
  const {liteReportFileName, logFileName, reportFileName} = getFullPackConfig();

  if (!isUiMode) {
    await assertThatTestNamesAndFilePathsAreUnique(fullTestRuns);
  }

  const {errors, warnings} = await getReportErrors(fullTestRuns, notIncludedInPackTests);

  unificateRunHashes(fullTestRuns);

  const apiStatistics = getTotalApiStatistics(apiStatisticsOfTests);
  const retries = getRetries(fullTestRuns);
  const exitCode = getExitCode(errors.length > 0, retries);

  const failedTestsMainParams = getFailedTestsMainParams(retries);
  const summaryPackResults = getSummaryPackResults(fullTestRuns, retries);

  return {
    apiStatistics,
    codeReport,
    customReportProperties: undefined,
    endE2edReason,
    endTimeInMs,
    errors,
    exitCode,
    failedTestsMainParams,
    fullTestRuns,
    liteReportFileName,
    logFileName,
    notIncludedInPackTests,
    reportFileName,
    retries,
    startInfo,
    summaryPackResults,
    warnings,
  };
};
