import {startJournalProcessing} from './startJournalProcessing';
import {writeJournalEvent} from './writeJournalEvent';

import type {AiJournalEventData} from '../../../types/internal';

/**
 * Adds event to the journal of AI pipeline run and starts the processing of the journal by the project script
 * in the background (not for a run outside the pipeline).
 * Never throws: a failure of the journal does not affect the work itself.
 * @internal
 */
export const addJournalEvent = (runDirectory: string, event: AiJournalEventData): void => {
  try {
    const {specPath} = writeJournalEvent(runDirectory, event);

    if (specPath !== undefined) {
      startJournalProcessing(runDirectory);
    }
  } catch (error) {
    process.stderr.write(`Cannot add event "${event.event}" to the journal: ${String(error)}\n`);
  }
};
