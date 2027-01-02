import {getEvents} from './getEvents';
import {getMedian} from './getMedian';

import type {AiJournalEvent, AiPageMetrics, AiTestPageOpening} from '../../../types/internal';

const getPageMetrics = (openings: readonly AiTestPageOpening[]): AiPageMetrics | [] => {
  const [first, ...next] = [...openings].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  if (first === undefined) {
    return [];
  }

  return {
    count: openings.length,
    failedCount: openings.filter(({isFailed}) => isFailed).length,
    firstDurationInMs: first.durationInMs,
    isByApplication: first.isByApplication,
    maxDurationInMs: Math.max(...openings.map(({durationInMs}) => durationInMs)),
    nextMedianDurationInMs: getMedian(next.map(({durationInMs}) => durationInMs)),
    nextMedianRequestDurationInMs: getMedian(
      next.flatMap(({requestDurationInMs}) => requestDurationInMs ?? []),
    ),
    page: first.page,
  };
};

/**
 * Get metrics of openings of pages in all tests runs of AI pipeline run (the slowest pages are the first).
 * @internal
 */
export const getPagesMetrics = (events: readonly AiJournalEvent[]): readonly AiPageMetrics[] => {
  const openings = getEvents(events, 'testsRunEnded').flatMap(({tests}) =>
    tests.flatMap(({pageOpenings}) => pageOpenings),
  );
  const groups = Object.groupBy(
    openings,
    ({isByApplication, page}) => `${page} ${isByApplication}`,
  );

  return Object.values(groups)
    .flatMap((group = []) => getPageMetrics(group))
    .sort((a, b) => b.maxDurationInMs - a.maxDurationInMs);
};
