import {join} from 'node:path';

import {writeChangesPatch} from '../git';

import {collectData} from './collectData';
import {getBaseCommit} from './getBaseCommit';
import {writePhasePatch} from './writePhasePatch';

import type {AiState} from '../../../types/internal';

type Options = Readonly<{projectDirectory: string; runDirectory: string; state: AiState}>;

/**
 * Writes the changes that AI pipeline run has made in the project by now (at the end of a phase or at a change
 * of the status): `result.patch` with all changes since the commit of its first start (rewritten each time)
 * and the patch with the changes of the ended phase only.
 * @internal
 */
export const writeResultPatches = ({
  projectDirectory,
  runDirectory,
  state: {phase},
}: Options): void => {
  const baseCommit = getBaseCommit(projectDirectory, runDirectory);

  collectData(runDirectory, 'result.patch', () =>
    writeChangesPatch({
      baseCommit,
      patchPath: join(runDirectory, 'result.patch'),
      projectDirectory,
    }),
  );

  collectData(runDirectory, 'patches', () =>
    writePhasePatch({baseCommit, phase, projectDirectory, runDirectory}),
  );
};
