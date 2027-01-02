import {addJournalEvent} from './journal';
import {readAiState} from './readAiState';
import {withAiStateLock} from './withAiStateLock';
import {writeAiState} from './writeAiState';

import type {AiJournalEventData, AiState} from '../../types/internal';

/**
 * Updates state of AI pipeline run: the only way to change existing state.
 * Several processes may change it at the same time (for example, `e2ed-ai state` and the end of `e2ed-ai test`).
 * Each change is an event of the journal of the run. Returns new state.
 * @internal
 */
export const updateAiState = (
  runDirectory: string,
  getNewState: (state: AiState) => AiState,
  getEvent: (newState: AiState, previousState: AiState) => AiJournalEventData,
): AiState => {
  const {newState, previousState} = withAiStateLock(runDirectory, () => {
    const state = readAiState(runDirectory);
    const changedState: AiState = {...getNewState(state), updatedAt: new Date().toISOString()};

    writeAiState(runDirectory, changedState);

    return {newState: changedState, previousState: state};
  });

  addJournalEvent(runDirectory, getEvent(newState, previousState));

  return newState;
};
