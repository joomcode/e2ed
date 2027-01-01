import {existsSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';

import {claimTmpDirectory} from './claimTmpDirectory';
import {AUTOTESTS_DIRECTORY_NAME} from './constants';
import {readDevStandInfo} from './devStand';
import {getAiRunDirectory} from './getAiRunDirectory';
import {getParentGoneSignal} from './getParentGoneSignal';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';
import {getTestArgs} from './getTestArgs';
import {getTestFileGlobs} from './getTestFileGlobs';
import {getTestsRunResult} from './getTestsRunResult';
import {getChangesHash} from './git';
import {addJournalEvent} from './journal';
import {moveAiReports} from './moveAiReports';
import {readAiState} from './readAiState';
import {runE2edForAi} from './runE2edForAi';
import {updateAiState} from './updateAiState';

import type {AiTestsRun} from '../../types/internal';

const numberLength = 2;

/**
 * Get origin of the application, whose pages the tests open: from the environment or of the dev stand of the run, if any.
 */
const getOrigin = (runDirectory: string): string | undefined => {
  const {E2ED_ORIGIN: definedOrigin = ''} = process.env;

  return definedOrigin === '' ? readDevStandInfo(runDirectory)?.url : definedOrigin;
};

/**
 * Subcommand
 * `e2ed-ai test <aiRunId> [--env <NAME>=<value>]... [--explore [--stop-before-step '<step name>']] <test files...>`:
 * waits until no other run of e2ed works in the project, runs tests by the pack `autotests/packs/ai.ts`
 * (on the dev stand of the run, if it has one), waits for the end of e2ed, moves its reports to the directory of the AI pipeline run and prints summary.
 * When the parent process (the agent session) is gone, stops waiting or stops e2ed: in explore mode its browsers
 * would stay open forever, and the next runs would wait for its end.
 * @internal
 */
export const test = async (args: readonly string[]): Promise<number> => {
  const {aiRunId, env, isExplore, stopBeforeStep, testFiles} = getTestArgs(args);
  const signal = getParentGoneSignal();
  const projectDirectory = getProjectDirectory(process.cwd());
  const runDirectory = getAiRunDirectory(projectDirectory, aiRunId);

  if (!existsSync(join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'packs', 'ai.ts'))) {
    throw new Error(`There is no pack "autotests/packs/ai.ts" in project "${projectDirectory}"`);
  }

  Object.assign(process.env, env);

  const testFileGlobs = getTestFileGlobs(projectDirectory, testFiles);
  const releaseTmpDirectory = await claimTmpDirectory(projectDirectory, signal);
  const origin = getOrigin(runDirectory);
  const number = readAiState(runDirectory).testsRuns.length + 1;
  const testsRunDirectory = join(
    runDirectory,
    `tests-${String(number).padStart(numberLength, '0')}`,
  );
  const outputPath = join(testsRunDirectory, 'output.log');
  const startedAt = new Date();

  mkdirSync(testsRunDirectory, {recursive: true});

  process.stdout.write(
    `Tests run ${number}${isExplore ? ' (explore mode)' : ''} started${origin === undefined ? '' : ` on ${origin}`}; e2ed output: "${outputPath}"\n`,
  );

  addJournalEvent(runDirectory, {
    changesHash: getChangesHash(projectDirectory),
    env,
    event: 'testsRunStarted',
    isExplore,
    number,
    origin,
    stopBeforeStep,
    testFileGlobs,
  });

  const exitCode = await runE2edForAi({
    aiRunId,
    isExplore,
    origin,
    outputPath,
    projectDirectory,
    signal,
    stopBeforeStep,
    testFileGlobs,
  }).finally(releaseTmpDirectory);
  const endedAt = new Date();
  const {firstTestStartTimeInMs, lines, statusCounts, summary, tests} = await getTestsRunResult({
    ...moveAiReports(projectDirectory, testsRunDirectory, startedAt),
    outputPath,
  });
  const durationInMs = endedAt.getTime() - startedAt.getTime();

  const testsRun: AiTestsRun = {
    directory: getProjectRelativePath(projectDirectory, testsRunDirectory),
    durationInMs,
    endedAt: endedAt.toISOString(),
    exitCode,
    isExplore,
    number,
    startedAt: startedAt.toISOString(),
    statusCounts,
    testFileGlobs,
  };

  updateAiState(
    runDirectory,
    (state) => ({...state, testsRuns: [...state.testsRuns, testsRun]}),
    () => ({
      ...testsRun,
      event: 'testsRunEnded',
      summary,
      tests,
      timeToFirstTestInMs:
        firstTestStartTimeInMs === undefined
          ? undefined
          : firstTestStartTimeInMs - startedAt.getTime(),
    }),
  );

  process.stdout.write(
    [
      `Tests run ${number} ended in ${Math.round(durationInMs / 1000)} s with exit code ${String(exitCode)}`,
      ...lines,
      '',
    ].join('\n'),
  );

  return exitCode ?? 1;
};
