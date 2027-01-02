import {UNFINISHED_AI_RUN_STATUSES} from '../constants';

import type {AiJournalEvent} from '../../../types/internal';

/**
 * Get events of AI pipeline run until its end (the last change of the status to `finished` or `stopped`):
 * later commands are not a part of the run.
 * @internal
 */
export const getEventsOfRun = (events: readonly AiJournalEvent[]): readonly AiJournalEvent[] => {
  const endIndex = events.findLastIndex(
    (event) =>
      event.event === 'stateChanged' &&
      event.field === 'status' &&
      !UNFINISHED_AI_RUN_STATUSES.includes(String(event.value)),
  );

  return endIndex === -1 ? events : events.slice(0, endIndex + 1);
};
