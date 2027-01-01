import {formatDuration, formatTable} from './format';

import type {AiTestsRunsMetrics} from '../../../types/internal';

const getCodeText = (isWithoutChanges: boolean | undefined): string => {
  if (isWithoutChanges === undefined) {
    return '-';
  }

  return isWithoutChanges ? 'not changed' : 'changed';
};

/**
 * Get section of `metrics.md` about tests runs.
 * @internal
 */
export const getTestsRunsText = ({
  changedBudget,
  count,
  exploreCount,
  failedCount,
  maxFailedInRow,
  runs,
  runsWithoutChangesCount,
}: AiTestsRunsMetrics): string =>
  [
    formatTable(
      [
        'Run',
        'Phase',
        'Mode',
        'Files',
        'Time',
        'To the first test',
        'Results',
        'Exit code',
        'Code',
      ],
      runs.map((run) => [
        run.number,
        run.phase ?? '-',
        run.isExplore ? 'explore' : 'normal',
        run.testFilesCount,
        formatDuration(run.durationInMs),
        formatDuration(run.timeToFirstTestInMs),
        Object.entries(run.statusCounts)
          .map(([status, statusCount]) => `${status}: ${statusCount}`)
          .join(', ') || '-',
        String(run.exitCode),
        getCodeText(run.isWithoutChanges),
      ]),
    ),
    `${count} runs (explore: ${exploreCount}), failed: ${failedCount}, failed in a row: ${maxFailedInRow}, without changes of the code since the previous run: ${runsWithoutChangesCount}${changedBudget === undefined ? '' : `, budget changed by a human: ${changedBudget}`}.`,
  ]
    .filter(Boolean)
    .join('\n\n');
