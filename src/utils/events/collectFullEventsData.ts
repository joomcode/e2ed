import {EndE2edReason} from '../../constants/internal';

import {endE2edReason as maybeEndE2edReason} from '../end';
import {
  readApiStatistics,
  readCodeReport,
  readEventsFromFiles,
  readNotIncludedInPackTests,
  readStartInfo,
} from '../fs';

import type {FullEventsData, UtcTimeInMs} from '../../types/internal';

/**
 * Collect full events data from all sources (for report).
 * @internal
 */
export const collectFullEventsData = async (): Promise<FullEventsData> => {
  const endE2edReason = maybeEndE2edReason ?? EndE2edReason.Unknown;
  const endTimeInMs = Date.now() as UtcTimeInMs;

  const [apiStatisticsOfTests, codeReport, fullTestRuns, notIncludedInPackTests, startInfo] =
    await Promise.all([
      readApiStatistics(),
      readCodeReport(),
      readEventsFromFiles([]),
      readNotIncludedInPackTests(),
      readStartInfo(),
    ]);

  return {
    apiStatisticsOfTests,
    codeReport,
    endE2edReason,
    endTimeInMs,
    fullTestRuns,
    notIncludedInPackTests,
    startInfo,
  };
};
