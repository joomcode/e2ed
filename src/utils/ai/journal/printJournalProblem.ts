import {join} from 'node:path';

import {JOURNAL_PROCESSING_LOG_FILE_NAME} from './constants';
import {readProcessingResult} from './processingResult';

/**
 * Prints line to stderr, if the last processing of the journal of AI pipeline run by the project script failed.
 * @internal
 */
export const printJournalProblem = (runDirectory: string): void => {
  const result = readProcessingResult(runDirectory);

  if (result === undefined || result.isSucceeded) {
    return;
  }

  process.stderr.write(
    `[journal] The script processJournal.mjs failed at ${result.endedAt} (${result.endReason}); its output: "${join(runDirectory, JOURNAL_PROCESSING_LOG_FILE_NAME)}" (see "Journal" in the document "e2ed-ai")\n`,
  );
};
