import {mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync} from 'node:fs';
import {join} from 'node:path';

import {writeChangesPatch} from '../git';

import {collectData} from './collectData';
import {getBaseCommit} from './getBaseCommit';

import type {AiState} from '../../../types/internal';

type Options = Readonly<{projectDirectory: string; runDirectory: string; state: AiState}>;

const notInFileNameRegExp = /[^\w-]/g;
const numberLength = 2;
const patchExtension = '.patch';

/**
 * Writes the changes that AI pipeline run has made in the project by now (at the end of a phase or at a change
 * of the status), relative to the commit of its first start: `result.patch` with all of them (rewritten each time) and, if the changes differ
 * from the previous ones, `patches/<number>-<phase>.patch` (without the content of binary files).
 * @internal
 */
export const writeResultPatches = ({projectDirectory, runDirectory, state}: Options): void => {
  const baseCommit = getBaseCommit(projectDirectory, runDirectory);

  collectData(runDirectory, 'result.patch', () =>
    writeChangesPatch({
      baseCommit,
      isBinary: true,
      patchPath: join(runDirectory, 'result.patch'),
      projectDirectory,
    }),
  );

  collectData(runDirectory, 'patches', () => {
    const patchesDirectory = join(runDirectory, 'patches');
    const newPatchPath = join(runDirectory, 'newPhase.patch');

    writeChangesPatch({
      baseCommit,
      isBinary: false,
      patchPath: newPatchPath,
      projectDirectory,
    });
    mkdirSync(patchesDirectory, {recursive: true});

    const patchNames = readdirSync(patchesDirectory).sort();
    const lastPatchName = patchNames.at(-1);
    const isChanged =
      lastPatchName === undefined
        ? statSync(newPatchPath).size > 0
        : !readFileSync(newPatchPath).equals(readFileSync(join(patchesDirectory, lastPatchName)));

    if (!isChanged) {
      rmSync(newPatchPath);

      return;
    }

    const number = String(patchNames.length + 1).padStart(numberLength, '0');
    const phase = (state.phase ?? 'start').replace(notInFileNameRegExp, '_');

    renameSync(newPatchPath, join(patchesDirectory, `${number}-${phase}${patchExtension}`));
  });
};
