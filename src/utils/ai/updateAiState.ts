import {readAiState} from './readAiState';
import {writeAiState} from './writeAiState';

import type {AiState} from '../../types/internal';

/**
 * Updates state of AI pipeline run: the only way to change existing state
 * (the place to add any processing of state changes, for example, logging them).
 * Returns new state.
 * @internal
 */
export const updateAiState = (
  runDirectory: string,
  getNewState: (state: AiState) => AiState,
): AiState => {
  const state = readAiState(runDirectory);
  const newState: AiState = {...getNewState(state), updatedAt: new Date().toISOString()};

  writeAiState(runDirectory, newState);

  return newState;
};
