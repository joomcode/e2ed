import {readFileSync} from 'node:fs';
import {join} from 'node:path';

import {AI_STATE_FILE_NAME} from './constants';

import type {AiState} from '../../types/internal';

/**
 * Reads state of AI pipeline run from its directory.
 * @internal
 */
export const readAiState = (runDirectory: string): AiState => {
  const statePath = join(runDirectory, AI_STATE_FILE_NAME);
  let stateJson: string;

  try {
    stateJson = readFileSync(statePath, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read state of AI pipeline run from "${statePath}": ${String(error)}`, {
      cause: error,
    });
  }

  try {
    return JSON.parse(stateJson) as AiState;
  } catch (error) {
    throw new Error(
      `State of AI pipeline run in "${statePath}" is not valid JSON: ${String(error)}`,
      {cause: error},
    );
  }
};
