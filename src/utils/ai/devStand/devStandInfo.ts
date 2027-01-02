import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {DEV_STAND_INFO_FILE_NAME} from './constants';

import type {DevStandInfo} from '../../../types/internal';

/**
 * Reads information about the dev stand of AI pipeline run, if there is any.
 * @internal
 */
export const readDevStandInfo = (runDirectory: string): DevStandInfo | undefined => {
  try {
    return JSON.parse(
      readFileSync(join(runDirectory, DEV_STAND_INFO_FILE_NAME), 'utf8'),
    ) as DevStandInfo;
  } catch {
    return undefined;
  }
};

/**
 * Writes information about the dev stand of AI pipeline run to its directory.
 * @internal
 */
export const writeDevStandInfo = (runDirectory: string, info: DevStandInfo): void => {
  writeFileSync(join(runDirectory, DEV_STAND_INFO_FILE_NAME), `${JSON.stringify(info, null, 2)}\n`);
};

/**
 * Removes the identifiers of the processes of the stopped dev stand from its `devStand.json`
 * (the system may give them to other programs later); the other data is needed after the stop too.
 * Does nothing, if the file describes another dev stand.
 * @internal
 */
export const removeDevStandPids = (runDirectory: string): void => {
  const info = readDevStandInfo(runDirectory);

  if (info?.pid !== process.pid) {
    return;
  }

  const {pid: _pid, serverPid: _serverPid, ...infoWithoutPids} = info;

  try {
    writeDevStandInfo(runDirectory, infoWithoutPids);
  } catch {
    // the directory of the run may be removed
  }
};
