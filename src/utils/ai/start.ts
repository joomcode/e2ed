import {existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

import {E2edError} from '../error';

import {createAiRun} from './createAiRun';
import {createLocalMainDocument} from './createLocalMainDocument';
import {findUnfinishedAiRun} from './findUnfinishedAiRun';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';

const newFlag = '--new';

/**
 * Subcommand `e2ed-ai start <spec> [--new]`: continues the unfinished AI pipeline run for the spec
 * or starts a new one; prints JSON with data of the run.
 * @internal
 */
export const start = (args: readonly string[]): number => {
  const isNew = args.includes(newFlag);
  const [specArg, ...restArgs] = args.filter((arg) => arg !== newFlag);

  if (specArg === undefined || restArgs.length > 0) {
    throw new E2edError(
      'Usage: e2ed-ai start <path to .feature file> [--new] (see "e2ed-ai help start")',
    );
  }

  const absoluteSpecPath = resolve(specArg);

  if (!absoluteSpecPath.endsWith('.feature') || !existsSync(absoluteSpecPath)) {
    throw new E2edError(`Spec file "${absoluteSpecPath}" does not exist or is not a .feature file`);
  }

  const projectDirectory = getProjectDirectory(dirname(absoluteSpecPath));
  const specPath = getProjectRelativePath(projectDirectory, absoluteSpecPath);
  const unfinishedRun = isNew ? undefined : findUnfinishedAiRun(projectDirectory, specPath);
  const localMainDocument = createLocalMainDocument(projectDirectory);
  const {runDirectory, state} = unfinishedRun ?? createAiRun(projectDirectory, specPath);

  const result = {
    aiRunId: state.aiRunId,
    isFirstRunInProject: localMainDocument.isCreated,
    isResumed: unfinishedRun !== undefined,
    localMainDocumentPath: getProjectRelativePath(projectDirectory, localMainDocument.path),
    projectDirectory,
    runDirectory,
    specPath,
    state,
  };

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

  return 0;
};
