import {getEvents} from './getEvents';

import type {AiJournalEvent, AiState, AiTestsRunsMetrics} from '../../../types/internal';

const packErrorStart = 'Pack error:';

/**
 * Get metrics of tests runs of AI pipeline run by the events of the journal.
 * @internal
 */
export const getTestsRunsMetrics = (
  events: readonly AiJournalEvent[],
  {testsRunsBudget}: AiState,
): AiTestsRunsMetrics => {
  const starts = getEvents(events, 'testsRunStarted');

  const getIsWithoutChanges = (number: number): boolean | undefined => {
    const index = starts.findIndex((start) => start.number === number);
    const changesHash = starts[index]?.changesHash;
    const previousHash = starts[index - 1]?.changesHash;

    return changesHash === undefined || previousHash === undefined
      ? undefined
      : changesHash === previousHash;
  };

  const runs = getEvents(events, 'testsRunEnded').map(
    ({
      durationInMs,
      exitCode,
      isExplore,
      number,
      phase,
      statusCounts,
      summary,
      testFileGlobs,
      timeToFirstTestInMs,
    }) => ({
      durationInMs,
      exitCode,
      isExplore,
      isWithoutChanges: getIsWithoutChanges(number),
      number,
      packErrorsCount: summary.filter((line) => line.startsWith(packErrorStart)).length,
      phase,
      statusCounts,
      testFilesCount: testFileGlobs.length,
      timeToFirstTestInMs,
    }),
  );
  let failedInRow = 0;
  let maxFailedInRow = 0;

  for (const {exitCode, isExplore} of runs) {
    if (!isExplore) {
      failedInRow = exitCode === 0 ? 0 : failedInRow + 1;
      maxFailedInRow = Math.max(maxFailedInRow, failedInRow);
    }
  }

  return {
    changedBudget: typeof testsRunsBudget === 'number' ? testsRunsBudget : undefined,
    count: runs.length,
    durationInMs: runs.reduce((sum, {durationInMs}) => sum + durationInMs, 0),
    exploreCount: runs.filter(({isExplore}) => isExplore).length,
    failedCount: runs.filter(({exitCode, isExplore}) => !isExplore && exitCode !== 0).length,
    maxFailedInRow,
    runs,
    runsWithoutChangesCount: runs.filter(({isWithoutChanges}) => isWithoutChanges === true).length,
  };
};
