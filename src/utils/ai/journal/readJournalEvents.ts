import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {JOURNAL_FILE_NAME} from './constants';

import type {AiJournalEvent} from '../../../types/internal';

/**
 * Reads all events of the journal of AI pipeline run (old runs may have no journal).
 * @internal
 */
export const readJournalEvents = (runDirectory: string): readonly AiJournalEvent[] => {
  const journalPath = join(runDirectory, JOURNAL_FILE_NAME);

  if (!existsSync(journalPath)) {
    return [];
  }

  return readFileSync(journalPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as AiJournalEvent);
};
