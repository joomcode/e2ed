import {renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {AI_STATE_FILE_NAME} from './constants';

import type {AiState} from '../../types/internal';

/**
 * Writes state of AI pipeline run to its directory atomically (through temporary file).
 * Do not use it directly to change state: use `updateAiState`.
 * @internal
 */
export const writeAiState = (runDirectory: string, state: AiState): void => {
  const statePath = join(runDirectory, AI_STATE_FILE_NAME);
  const temporaryStatePath = `${statePath}.tmp`;

  writeFileSync(temporaryStatePath, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(temporaryStatePath, statePath);
};
