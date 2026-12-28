import {readdirSync} from 'node:fs';
import {join} from 'node:path';

import {getAiRunsDirectory} from '../getAiRunsDirectory';
import {isProcessAlive} from '../isProcessAlive';
import {readAiState} from '../readAiState';

import {readDevStandInfo} from './devStandInfo';

import type {DevStandInfo} from '../../../types/internal';

type Owner = Readonly<{info: DevStandInfo; status: string}>;

/**
 * Get status of AI pipeline run by its directory (`unknown`, if its state cannot be read).
 */
const getStatus = (runDirectory: string): string => {
  try {
    return readAiState(runDirectory).status;
  } catch {
    return 'unknown';
  }
};

/**
 * Finds the working dev stand of AI pipeline run of the project that uses any of the ports
 * (by files `devStand.json` in the directories of runs).
 * @internal
 */
export const findPortsOwner = (
  projectDirectory: string,
  ports: readonly number[],
): Owner | undefined => {
  const runsDirectory = getAiRunsDirectory(projectDirectory);
  let runIds: readonly string[] = [];

  try {
    runIds = readdirSync(runsDirectory);
  } catch {}

  for (const runId of runIds) {
    const runDirectory = join(runsDirectory, runId);
    const info = readDevStandInfo(runDirectory);

    if (
      info !== undefined &&
      info.ports.some((port) => ports.includes(port)) &&
      (isProcessAlive(info.pid) || isProcessAlive(info.serverPid))
    ) {
      // the file may be in the directory of another run that uses this dev stand
      return {info, status: getStatus(join(runsDirectory, info.aiRunId))};
    }
  }

  return undefined;
};
