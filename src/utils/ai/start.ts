import {existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

import {createAiRun} from './createAiRun';
import {createLocalMainDocument} from './createLocalMainDocument';
import {findUnfinishedAiRun} from './findUnfinishedAiRun';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';
import {addJournalEvent, addJournalEventAndWait, assertProcessJournalScript} from './journal';
import {writeStartSnapshot} from './snapshot';

import type {AiJournalEventData, AiState} from '../../types/internal';

const newFlag = '--new';

/**
 * Get event of the journal about the start (or the continuation) of the run.
 */
const getStartEvent = (
  {e2edVersion, playwrightVersion, specPath, status}: AiState,
  isResumed: boolean,
  snapshotPath?: string,
): AiJournalEventData => ({
  e2edVersion,
  event: isResumed ? 'runContinued' : 'runStarted',
  playwrightVersion,
  snapshotPath,
  specPath,
  status,
});

const printJson = (value: object): void => {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
};

/**
 * Subcommand `e2ed-ai start [<spec> [--new]]`: continues the unfinished AI pipeline run for the spec
 * or starts a new one, and waits until the project script has processed its journal;
 * without spec, starts a new run outside the pipeline. Prints JSON with data of the run.
 * @internal
 */
export const start = async (args: readonly string[]): Promise<number> => {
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

    addJournalEvent(runDirectory, getStartEvent(state, false));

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
  const unfinishedRun = isNew
    ? undefined
    : findUnfinishedAiRun(projectDirectory, ({state: {specPath: path}}) => path === specPath);
  const localMainDocument = createLocalMainDocument(projectDirectory);
  const {runDirectory, state} = unfinishedRun ?? createAiRun(projectDirectory, specPath);
  const isResumed = unfinishedRun !== undefined;
  const snapshotPath = writeStartSnapshot({
    absoluteSpecPath,
    isResumed,
    projectDirectory,
    runDirectory,
    state,
  });
  const journalProcessing = await addJournalEventAndWait(
    runDirectory,
    getStartEvent(state, isResumed, snapshotPath),
  );

  printJson({
    aiRunId: state.aiRunId,
    isFirstRunInProject: localMainDocument.isEmpty,
    isResumed,
    journalProcessing,
    localMainDocumentPath: getProjectRelativePath(projectDirectory, localMainDocument.path),
    projectDirectory,
    runDirectory,
    specPath,
    state,
  });

  return 0;
};
