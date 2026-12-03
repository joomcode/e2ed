import {TestRunStatus} from '../../constants/internal';

import {getRunErrorSummary} from './getRunErrorSummary';

import type {FullTestRun, TestMetaPlaceholder} from '../../types/internal';

/**
 * Get text summary of test runs (for example, from HTML report):
 * counts of runs by status and a line for each not passed run, with the short summary of its error.
 */
export const getFullTestRunsSummary = <TestMeta = TestMetaPlaceholder>(
  fullTestRuns: readonly FullTestRun<TestMeta>[],
): string => {
  const statusCounts: Record<string, number> = {};

  for (const {status} of fullTestRuns) {
    statusCounts[status] = (statusCounts[status] ?? 0) + 1;
  }

  const counts = Object.entries(statusCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([status, count]) => `${status}: ${count}`)
    .join(', ');

  const lines = [`Test runs: ${fullTestRuns.length}${counts === '' ? '' : ` (${counts})`}`];

  const notPassedRuns = fullTestRuns
    .filter(({status}) => status !== TestRunStatus.Passed && status !== TestRunStatus.Skipped)
    .sort((a, b) => a.filePath.localeCompare(b.filePath) || a.retryIndex - b.retryIndex);

  for (const {filePath, name, retryIndex, runError, status} of notPassedRuns) {
    const error = runError === undefined ? 'no error' : getRunErrorSummary(String(runError));

    lines.push(`- ${status} (retry ${retryIndex}): ${filePath}, test "${name}": ${error}`);
  }

  return lines.join('\n');
};
