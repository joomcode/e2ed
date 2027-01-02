import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

import {AI_RUN_ID_REG_EXP, AI_STATE_FILE_NAME, UNFINISHED_AI_RUN_STATUSES} from './constants';
import {getAiRunsDirectory} from './getAiRunsDirectory';
import {readAiState} from './readAiState';

import type {AiState} from '../../types/internal';

type AiRun = Readonly<{runDirectory: string; state: AiState}>;

/**
 * Finds the last unfinished AI pipeline run (not a run outside the pipeline), for which the predicate returns `true` (if any).
 * @internal
 */
export const findUnfinishedAiRun = (
  projectDirectory: string,
  predicate: (run: AiRun) => boolean,
): AiRun | undefined => {
  const runsDirectory = getAiRunsDirectory(projectDirectory);

  if (!existsSync(runsDirectory)) {
    return undefined;
  }

  let lastRun: AiRun | undefined;

  for (const directoryName of readdirSync(runsDirectory)) {
    const runDirectory = join(runsDirectory, directoryName);

    if (
      !AI_RUN_ID_REG_EXP.test(directoryName) ||
      !existsSync(join(runDirectory, AI_STATE_FILE_NAME))
    ) {
      continue;
    }

    const run: AiRun = {runDirectory, state: readAiState(runDirectory)};
    const {createdAt, specPath, status} = run.state;

    if (
      specPath !== undefined &&
      UNFINISHED_AI_RUN_STATUSES.includes(status) &&
      (lastRun === undefined || lastRun.state.createdAt < createdAt) &&
      predicate(run)
    ) {
      lastRun = run;
    }
  }

  return lastRun;
};
