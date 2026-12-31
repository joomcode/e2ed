import {statSync} from 'node:fs';
import {join} from 'node:path';

import {collectTranscripts} from '../transcripts';

import {JOURNAL_FILE_NAME, PROCESSING_DELAY_IN_MS} from './constants';
import {releaseJournalLock, takeJournalLock, updateJournalLock} from './journalLock';
import {readProcessingResult, writeProcessingResult} from './processingResult';
import {runProcessJournalScript} from './runProcessJournalScript';
import {writeJournalEvent} from './writeJournalEvent';

/**
 * Processes the journal once: runs the project script and saves its result.
 * Writes the first failure and the recovery after it to the journal (after such an event the script is run once more).
 */
const processOnce = async (runDirectory: string): Promise<void> => {
  const wasSucceeded = readProcessingResult(runDirectory)?.isSucceeded ?? true;
  const startedAt = new Date().toISOString();
  const failure = await runProcessJournalScript(runDirectory).catch(String);
  const isSucceeded = failure === undefined;

  writeProcessingResult(runDirectory, {
    endReason: failure ?? 'exit code 0',
    endedAt: new Date().toISOString(),
    isSucceeded,
    startedAt,
  });

  if (isSucceeded && !wasSucceeded) {
    writeJournalEvent(runDirectory, {event: 'journalProcessingRecovered'});
  }

  if (!isSucceeded && wasSucceeded) {
    writeJournalEvent(runDirectory, {endReason: failure, event: 'journalProcessingFailed'});
  }
};

/**
 * Collects the transcripts of the agent, if needed, and processes the journal of AI pipeline run by the project script,
 * again and again while there are new events
 * (in a separate background process; the lock is already taken for it).
 * @internal
 */
export const runJournalProcessing = async (runDirectory: string): Promise<void> => {
  const getJournalSize = (): number => statSync(join(runDirectory, JOURNAL_FILE_NAME)).size;
  let processedSize = 0;

  do {
    try {
      while (getJournalSize() > processedSize) {
        updateJournalLock(runDirectory, process.pid);

        await new Promise((resolve) => {
          setTimeout(resolve, PROCESSING_DELAY_IN_MS);
        });

        const size = getJournalSize();

        await collectTranscripts(runDirectory);
        await processOnce(runDirectory);

        processedSize = size;
      }
    } finally {
      releaseJournalLock(runDirectory);
    }

    // an event could be added between the last check and the release of the lock
  } while (getJournalSize() > processedSize && takeJournalLock(runDirectory));
};
