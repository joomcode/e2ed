import {formatDuration, formatTable} from './format';

import type {
  AiChangesMetrics,
  AiCommandsMetrics,
  AiDevStandMetrics,
  AiPageMetrics,
  AiPatchMetrics,
  AiQualityMetrics,
  AiTestMetrics,
} from '../../../types/internal';

const getPatchText = ({addedLines, files, removedLines}: AiPatchMetrics): string =>
  `${files} files, +${addedLines} −${removedLines}`;

/**
 * Get section of `metrics.md` about changes of the code.
 * @internal
 */
export const getChangesText = ({afterReviewStart, result}: AiChangesMetrics): string =>
  [
    `- All changes: ${getPatchText(result)}`,
    `- Since the start of the review: ${getPatchText(afterReviewStart)}`,
  ].join('\n');

/**
 * Get section of `metrics.md` about the dev stand.
 * @internal
 */
export const getDevStandText = ({
  failedAttemptsCount,
  repairsCount,
  startsCount,
  timesToReadyInMs,
  unexpectedExitsCount,
  usedOtherDevStand,
}: AiDevStandMetrics): string =>
  [
    `- Starts: ${startsCount}, time to readiness: ${timesToReadyInMs.map(formatDuration).join(', ') || '-'}`,
    `- Failed attempts: ${failedAttemptsCount}, repairs: ${repairsCount}, unexpected exits: ${unexpectedExitsCount}`,
    ...(usedOtherDevStand ? ['- The dev stand of another run was used'] : []),
  ].join('\n');

/**
 * Get section of `metrics.md` about pages.
 * @internal
 */
export const getPagesText = (pages: readonly AiPageMetrics[]): string =>
  formatTable(
    ['Page', 'Opened by', 'Count', 'Failed', 'First', 'Median of next', 'Its request', 'Max'],
    pages.map((page) => [
      page.page,
      page.isByApplication ? 'application' : 'test',
      page.count,
      page.failedCount,
      formatDuration(page.firstDurationInMs),
      formatDuration(page.nextMedianDurationInMs),
      formatDuration(page.nextMedianRequestDurationInMs),
      formatDuration(page.maxDurationInMs),
    ]),
  );

/**
 * Get section of `metrics.md` about project scripts.
 * @internal
 */
export const getScriptsText = ({scripts}: AiCommandsMetrics): string =>
  formatTable(
    ['Script', 'Runs', 'Failed', 'Total time', 'Max time'],
    Object.entries(scripts).map(([name, script]) => [
      name,
      script.count,
      script.failedCount,
      formatDuration(script.durationInMs),
      formatDuration(script.maxDurationInMs),
    ]),
  );

/**
 * Get section of `metrics.md` about tests.
 * @internal
 */
export const getTestsText = (tests: readonly AiTestMetrics[]): string =>
  formatTable(
    ['Identifier', 'Test', 'Last status', 'Runs', 'Failed', 'Median time', 'Max time'],
    tests.map((test) => [
      test.testIdentifier ?? '-',
      test.testPath,
      test.lastStatus ?? 'not run',
      test.runsCount,
      test.failedCount,
      formatDuration(test.medianDurationInMs),
      formatDuration(test.maxDurationInMs),
    ]),
  );

/**
 * Get section of `metrics.md` about signs of problems.
 * @internal
 */
export const getQualityText = (quality: AiQualityMetrics): string =>
  [
    `- Stops with a question to a human: ${quality.questionsCount}`,
    `- Observations of the orchestrator: ${quality.observationsCount}`,
    `- Rejected findings of the reviewer: ${quality.rejectedFindingsCount}`,
    `- Excluded scenarios: ${quality.excludedScenariosCount}`,
    `- Failures of processJournal.mjs: ${quality.journalProcessingFailuresCount}`,
    `- Data that was not collected: ${quality.notCollectedData.join('; ') || 'none'}`,
  ].join('\n');
