import {addJournalEvent} from './journal';
import {readAiState} from './readAiState';
import {writeAiState} from './writeAiState';

import type {AiJournalEventData, AiState} from '../../types/internal';

/**
 * Updates state of AI pipeline run: the only way to change existing state.
 * Each change is an event of the journal of the run. Returns new state.
 * @internal
 */
export const updateAiState = (
  runDirectory: string,
  getNewState: (state: AiState) => AiState,
  getEvent: (newState: AiState, previousState: AiState) => AiJournalEventData,
): AiState => {
  const state = readAiState(runDirectory);
  const newState: AiState = {...getNewState(state), updatedAt: new Date().toISOString()};

  writeAiState(runDirectory, newState);
  addJournalEvent(runDirectory, getEvent(newState, state));

  return newState;
};
