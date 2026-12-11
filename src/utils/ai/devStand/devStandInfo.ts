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
