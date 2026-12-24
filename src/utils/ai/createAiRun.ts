import {mkdirSync} from 'node:fs';
import {join} from 'node:path';

import {createAiRunId} from './createAiRunId';
import {getAiRunsDirectory} from './getAiRunsDirectory';
import {getE2edDirectory} from './getE2edDirectory';
import {getPlaywrightTestDirectory} from './getPlaywrightTestDirectory';
import {readPackageVersion} from './readPackageVersion';
import {writeAiState} from './writeAiState';

import type {AiState} from '../../types/internal';

type Return = Readonly<{runDirectory: string; state: AiState}>;

/**
 * Creates new AI pipeline run for the spec, or new run outside the pipeline (without spec):
 * its directory and initial state.
 * @internal
 */
export const createAiRun = (projectDirectory: string, specPath?: string): Return => {
  const aiRunId = createAiRunId();
  const runDirectory = join(getAiRunsDirectory(projectDirectory), aiRunId);
  const now = new Date().toISOString();

  mkdirSync(runDirectory, {recursive: true});

  const state: AiState = {
    aiRunId,
    createdAt: now,
    e2edVersion: readPackageVersion(getE2edDirectory()),
    playwrightVersion: readPackageVersion(getPlaywrightTestDirectory()),
    specPath,
    status: 'running',
    testsRuns: [],
    updatedAt: now,
  };

  writeAiState(runDirectory, state);

  return {runDirectory, state};
};
