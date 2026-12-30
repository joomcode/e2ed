import {appendFileSync} from 'node:fs';
import {join} from 'node:path';

import {readAiState} from '../readAiState';

import {JOURNAL_FILE_NAME} from './constants';

import type {AiJournalEventData, AiState} from '../../../types/internal';

/**
 * Writes event to the journal of AI pipeline run (with the time and the current phase of the run);
 * returns the current state of the run.
 * @internal
 */
export const writeJournalEvent = (
  runDirectory: string,
  {event, ...data}: AiJournalEventData,
): AiState => {
  const state = readAiState(runDirectory);
  // eslint-disable-next-line sort-keys -- the common fields are the first ones in each line of the journal
  const line = JSON.stringify({time: new Date().toISOString(), event, phase: state.phase, ...data});

  appendFileSync(join(runDirectory, JOURNAL_FILE_NAME), `${line}\n`);

  return state;
};
