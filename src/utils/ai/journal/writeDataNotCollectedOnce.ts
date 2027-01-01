import {readJournalEvents} from './readJournalEvents';
import {writeJournalEvent} from './writeJournalEvent';

/**
 * Writes event `dataNotCollected` to the journal of AI pipeline run, if there is no such event about the same data yet
 * (the background processing of the journal tries to collect the data again and again).
 * @internal
 */
export const writeDataNotCollectedOnce = (
  runDirectory: string,
  data: string,
  error: unknown,
): void => {
  const isWritten = readJournalEvents(runDirectory).some(
    (event) => event.event === 'dataNotCollected' && event.data === data,
  );

  if (!isWritten) {
    writeJournalEvent(runDirectory, {data, error: String(error), event: 'dataNotCollected'});
  }
};
