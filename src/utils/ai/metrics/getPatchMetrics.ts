import {readFileSync} from 'node:fs';

import type {AiPatchMetrics} from '../../../types/internal';

const fileStart = 'diff --git ';
const hunkStart = '@@ ';

/**
 * Get size of the changes in the patch file.
 * @internal
 */
export const getPatchMetrics = (patchPath: string): AiPatchMetrics => {
  let addedLines = 0;
  let files = 0;
  let isInHunk = false;
  let removedLines = 0;

  for (const line of readFileSync(patchPath, 'utf8').split('\n')) {
    if (line.startsWith(fileStart)) {
      files += 1;
      isInHunk = false;
    } else if (line.startsWith(hunkStart)) {
      isInHunk = true;
    } else if (isInHunk && line.startsWith('+')) {
      addedLines += 1;
    } else if (isInHunk && line.startsWith('-')) {
      removedLines += 1;
    }
  }

  return {addedLines, files, removedLines};
};
