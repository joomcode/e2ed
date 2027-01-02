import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {join} from 'node:path';

import {writeTreesPatch, writeWorkingTree} from '../git';

type Options = Readonly<{
  baseCommit: string;
  phase: string | undefined;
  projectDirectory: string;
  runDirectory: string;
}>;

const notInFileNameRegExp = /[^\w-]/g;
const numberLength = 2;

/**
 * Get identifier of the git tree with the files of the project at the end of the previous phase, if there is any.
 */
const readPreviousTree = (treePath: string): string | undefined => {
  try {
    return readFileSync(treePath, 'utf8').trimEnd();
  } catch {
    return undefined;
  }
};

/**
 * Writes the changes of the project made during the ended phase of AI pipeline run (since the end of the previous one),
 * if there are any, to `patches/<number>-<phase>.patch` (without the content of binary files).
 * The files of the project at the end of the phase are saved to the directory `patchesData` for the next patch.
 * @internal
 */
export const writePhasePatch = ({
  baseCommit,
  phase = 'start',
  projectDirectory,
  runDirectory,
}: Options): void => {
  const dataDirectory = join(runDirectory, 'patchesData');
  const newPatchPath = join(dataDirectory, 'new.patch');
  const patchesDirectory = join(runDirectory, 'patches');
  const treePath = join(dataDirectory, 'tree.txt');

  const {env, tree} = writeWorkingTree(projectDirectory, dataDirectory);

  writeTreesPatch({
    env,
    from: readPreviousTree(treePath) ?? baseCommit,
    patchPath: newPatchPath,
    projectDirectory,
    tree,
  });

  if (statSync(newPatchPath).size === 0) {
    rmSync(newPatchPath);
  } else {
    mkdirSync(patchesDirectory, {recursive: true});

    const number = String(readdirSync(patchesDirectory).length + 1).padStart(numberLength, '0');
    const patchName = `${number}-${phase.replace(notInFileNameRegExp, '_')}.patch`;

    renameSync(newPatchPath, join(patchesDirectory, patchName));
  }

  writeFileSync(treePath, `${tree}\n`);
};
