import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {JOURNAL_FILE_NAME} from './constants';

import type {AiJournalEvent} from '../../../types/internal';

/**
 * Reads all events of the journal of AI pipeline run (old runs may have no journal).
 * The last line without a line feed is skipped: another process is writing it right now.
 * @internal
 */
export const readJournalEvents = (runDirectory: string): readonly AiJournalEvent[] => {
  const journalPath = join(runDirectory, JOURNAL_FILE_NAME);

  if (!existsSync(journalPath)) {
    return [];
  }

  return readFileSync(journalPath, 'utf8')
    .split('\n')
    .slice(0, -1)
    .map((line) => JSON.parse(line) as AiJournalEvent);
};
