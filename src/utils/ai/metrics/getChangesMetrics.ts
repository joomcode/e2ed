import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

import {getPatchMetrics} from './getPatchMetrics';

import type {AiChangesMetrics, AiPatchMetrics} from '../../../types/internal';

/**
 * Phase of the review (see the document `e2ed-ai`).
 */
const reviewPhase = 'F12';

const noChanges: AiPatchMetrics = {addedLines: 0, files: 0, removedLines: 0};

/**
 * Get metrics of changes of the code in AI pipeline run by its patches (`result.patch` and `patches`).
 * @internal
 */
export const getChangesMetrics = (runDirectory: string): AiChangesMetrics => {
  const patchesDirectory = join(runDirectory, 'patches');
  const resultPath = join(runDirectory, 'result.patch');
  const names = existsSync(patchesDirectory) ? readdirSync(patchesDirectory).sort() : [];

  const byPatches = names.map((patch) => ({
    ...getPatchMetrics(join(patchesDirectory, patch)),
    patch,
    // like `F12` from `07-F12.patch`
    phase: patch.replace(/^\d+-|\.patch$/g, ''),
  }));
  const reviewIndex = byPatches.findIndex(({phase}) => phase === reviewPhase);
  const patchesAfterReviewStart = reviewIndex === -1 ? [] : byPatches.slice(reviewIndex);

  return {
    // files changed several times are counted several times
    afterReviewStart: patchesAfterReviewStart.reduce(
      (sum, {addedLines, files, removedLines}) => ({
        addedLines: sum.addedLines + addedLines,
        files: sum.files + files,
        removedLines: sum.removedLines + removedLines,
      }),
      noChanges,
    ),
    byPatches,
    result: existsSync(resultPath) ? getPatchMetrics(resultPath) : noChanges,
  };
};
