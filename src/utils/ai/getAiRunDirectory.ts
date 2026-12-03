import {existsSync} from 'node:fs';
import {join} from 'node:path';

import {E2edError} from '../error';

import {assertAiRunId} from './assertAiRunId';
import {getAiRunsDirectory} from './getAiRunsDirectory';

/**
 * Get absolute path to the existing directory of AI pipeline run.
 * @internal
 */
export const getAiRunDirectory = (
  projectDirectory: string,
  aiRunId: string | undefined,
): string => {
  assertAiRunId(aiRunId);

  const runDirectory = join(getAiRunsDirectory(projectDirectory), aiRunId);

  if (!existsSync(runDirectory)) {
    throw new E2edError(
      `Directory of AI pipeline run "${aiRunId}" does not exist: "${runDirectory}" (runs are created by "e2ed-ai start")`,
    );
  }

  return runDirectory;
};
