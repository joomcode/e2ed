import {readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {JOURNAL_PROCESSING_RESULT_FILE_NAME} from './constants';

import type {AiJournalProcessingResult} from '../../../types/internal';

/**
 * Reads the result of the last processing of the journal, if there is any.
 * @internal
 */
export const readProcessingResult = (
  runDirectory: string,
): AiJournalProcessingResult | undefined => {
  try {
    return JSON.parse(
      readFileSync(join(runDirectory, JOURNAL_PROCESSING_RESULT_FILE_NAME), 'utf8'),
    ) as AiJournalProcessingResult;
  } catch {
    return undefined;
  }
};

/**
 * Writes the result of the last processing of the journal (atomically, through temporary file).
 * @internal
 */
export const writeProcessingResult = (
  runDirectory: string,
  result: AiJournalProcessingResult,
): void => {
  const resultPath = join(runDirectory, JOURNAL_PROCESSING_RESULT_FILE_NAME);
  const temporaryResultPath = `${resultPath}.tmp`;

  writeFileSync(temporaryResultPath, `${JSON.stringify(result, null, 2)}\n`);
  renameSync(temporaryResultPath, resultPath);
};
