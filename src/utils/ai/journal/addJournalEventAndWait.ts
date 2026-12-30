import {join} from 'node:path';

import {addJournalEvent} from './addJournalEvent';
import {
  JOURNAL_PROCESSING_LOG_FILE_NAME,
  PROCESSING_CHECK_INTERVAL_IN_MS,
  PROCESSING_WAITING_TIMEOUT_IN_MS,
} from './constants';
import {getIsJournalLocked} from './journalLock';
import {readProcessingResult} from './processingResult';

import type {AiJournalEventData} from '../../../types/internal';

type Return = Readonly<{
  /**
   * How the script ended (like `exit code 1`), or that it still works.
   */
  endReason: string;
  isSucceeded: boolean;
  /**
   * Path to the output of the script.
   */
  outputPath: string;
}>;

/**
 * Adds event to the journal of AI pipeline run (of the pipeline, not outside it) and waits until the project script
 * has processed the whole journal with this event; returns the result of the processing.
 * If the script does not have time to end, it goes on in the background.
 * @internal
 */
export const addJournalEventAndWait = async (
  runDirectory: string,
  event: AiJournalEventData,
): Promise<Return> => {
  const outputPath = join(runDirectory, JOURNAL_PROCESSING_LOG_FILE_NAME);
  const startTimeInMs = Date.now();
  const startedAt = new Date(startTimeInMs).toISOString();

  addJournalEvent(runDirectory, event);

  while (Date.now() - startTimeInMs < PROCESSING_WAITING_TIMEOUT_IN_MS) {
    await new Promise((resolve) => {
      setTimeout(resolve, PROCESSING_CHECK_INTERVAL_IN_MS);
    });

    // the lock is released only when all events of the journal are processed
    if (getIsJournalLocked(runDirectory)) {
      continue;
    }

    const result = readProcessingResult(runDirectory);

    if (result !== undefined && result.startedAt >= startedAt) {
      return {endReason: result.endReason, isSucceeded: result.isSucceeded, outputPath};
    }
  }

  return {
    endReason: `the script has not ended in ${PROCESSING_WAITING_TIMEOUT_IN_MS / 1_000} seconds and goes on in the background: run the same command again to wait for it`,
    isSucceeded: false,
    outputPath,
  };
};
