import {rm} from 'node:fs/promises';

import type {DirectoryPathFromRoot} from '../../types/internal';

const options = {force: true, maxRetries: 8, recursive: true};

/**
 * Remove directory by path (recursive and with force).
 * Never rejects: if the directory cannot be removed, it simply remains.
 * @internal
 */
export const removeDirectory = (path: DirectoryPathFromRoot): Promise<void> =>
  rm(path, options).catch(() => {});
