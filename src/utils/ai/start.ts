import {existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

import {createAiRun} from './createAiRun';
import {createLocalMainDocument} from './createLocalMainDocument';
import {findUnfinishedAiRun} from './findUnfinishedAiRun';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';
import {addJournalEvent, assertProcessJournalScript} from './journal';

import type {AiState} from '../../types/internal';

const newFlag = '--new';

/**
 * Adds event about the start (or the continuation) of the run to its journal.
 */
const addStartEvent = (
  runDirectory: string,
  {e2edVersion, playwrightVersion, specPath, status}: AiState,
  isResumed: boolean,
): void =>
  addJournalEvent(runDirectory, {
    e2edVersion,
    event: isResumed ? 'runContinued' : 'runStarted',
    playwrightVersion,
    specPath,
    status,
  });

const printJson = (value: object): void => {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
};

/**
 * Subcommand `e2ed-ai start [<spec> [--new]]`: continues the unfinished AI pipeline run for the spec
 * or starts a new one; without spec, starts a new run outside the pipeline. Prints JSON with data of the run.
 * @internal
 */
export const start = (args: readonly string[]): number => {
  const isNew = args.includes(newFlag);
  const [specArg, ...restArgs] = args.filter((arg) => arg !== newFlag);

  if (restArgs.length > 0 || (specArg === undefined && isNew)) {
    throw new Error(
      'Usage: e2ed-ai start [<path to .feature file> [--new]] (see "e2ed-ai help start")',
    );
  }

  if (specArg === undefined) {
    const projectDirectory = getProjectDirectory(process.cwd());
    const {runDirectory, state} = createAiRun(projectDirectory);

    addStartEvent(runDirectory, state, false);

    printJson({aiRunId: state.aiRunId, projectDirectory, runDirectory, state});

    return 0;
  }

  const absoluteSpecPath = resolve(specArg);

  if (!absoluteSpecPath.endsWith('.feature') || !existsSync(absoluteSpecPath)) {
    throw new Error(`Spec file "${absoluteSpecPath}" does not exist or is not a .feature file`);
  }

  const projectDirectory = getProjectDirectory(dirname(absoluteSpecPath));

  assertProcessJournalScript(projectDirectory);

  const specPath = getProjectRelativePath(projectDirectory, absoluteSpecPath);
  const unfinishedRun = isNew ? undefined : findUnfinishedAiRun(projectDirectory, specPath);
  const localMainDocument = createLocalMainDocument(projectDirectory);
  const {runDirectory, state} = unfinishedRun ?? createAiRun(projectDirectory, specPath);

  addStartEvent(runDirectory, state, unfinishedRun !== undefined);

  printJson({
    aiRunId: state.aiRunId,
    isFirstRunInProject: localMainDocument.isEmpty,
    isResumed: unfinishedRun !== undefined,
    localMainDocumentPath: getProjectRelativePath(projectDirectory, localMainDocument.path),
    projectDirectory,
    runDirectory,
    specPath,
    state,
  });

  return 0;
};
