import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

import {AI_RUN_ID_REG_EXP, AI_STATE_FILE_NAME, UNFINISHED_AI_RUN_STATUSES} from './constants';
import {getAiRunsDirectory} from './getAiRunsDirectory';
import {readAiState} from './readAiState';

import type {AiState} from '../../types/internal';

type Return = Readonly<{runDirectory: string; state: AiState}> | undefined;

/**
 * Finds the last unfinished AI pipeline run for the spec (if any).
 * @internal
 */
export const findUnfinishedAiRun = (projectDirectory: string, specPath: string): Return => {
  const runsDirectory = getAiRunsDirectory(projectDirectory);

  if (!existsSync(runsDirectory)) {
    return undefined;
  }

  let lastRun: Return;

  for (const directoryName of readdirSync(runsDirectory)) {
    const runDirectory = join(runsDirectory, directoryName);

    if (
      !AI_RUN_ID_REG_EXP.test(directoryName) ||
      !existsSync(join(runDirectory, AI_STATE_FILE_NAME))
    ) {
      continue;
    }

    const state = readAiState(runDirectory);

    if (state.specPath !== specPath || !UNFINISHED_AI_RUN_STATUSES.includes(state.status)) {
      continue;
    }

    if (lastRun === undefined || lastRun.state.createdAt < state.createdAt) {
      lastRun = {runDirectory, state};
    }
  }

  return lastRun;
};
