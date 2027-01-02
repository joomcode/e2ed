import {writeJournalEvent} from '../journal';

/**
 * Collects a part of the data of AI pipeline run for its journal.
 * Never throws: a failure is written to the journal and does not affect the work itself.
 * @internal
 */
export const collectData = (runDirectory: string, data: string, collect: () => void): void => {
  try {
    collect();
  } catch (error) {
    try {
      writeJournalEvent(runDirectory, {data, error: String(error), event: 'dataNotCollected'});
    } catch {
      // the event about the command itself will report the problem of the journal
    }
  }
};
