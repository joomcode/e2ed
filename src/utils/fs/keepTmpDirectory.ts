import {existsSync} from 'node:fs';
import {rename} from 'node:fs/promises';

import {TMP_DIRECTORY_PATH} from '../../constants/internal';

/**
 * Renames temporary directory to the first free name of `tmp1`, `tmp2`, etc. in the same directory,
 * to investigate by its content (for example, by the compiled pack), what went wrong in the run.
 * Returns new path of the directory, or `undefined`, if there is no temporary directory.
 * @internal
 */
export const keepTmpDirectory = async (): Promise<string | undefined> => {
  if (!existsSync(TMP_DIRECTORY_PATH)) {
    return undefined;
  }

  let index = 1;

  while (existsSync(`${TMP_DIRECTORY_PATH}${index}`)) {
    index += 1;
  }

  const newPath = `${TMP_DIRECTORY_PATH}${index}`;

  await rename(TMP_DIRECTORY_PATH, newPath);

  return newPath;
};
