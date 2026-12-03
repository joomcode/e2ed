import {existsSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';

import {E2edError} from '../error';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';
import {getAiRunDirectory} from './getAiRunDirectory';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';
import {getTestFileGlobs} from './getTestFileGlobs';
import {getTestsRunResult} from './getTestsRunResult';
import {moveAiReports} from './moveAiReports';
import {readAiState} from './readAiState';
import {runE2edForAi} from './runE2edForAi';
import {updateAiState} from './updateAiState';

import type {AiTestsRun} from '../../types/internal';

const exploreFlag = '--explore';
const numberLength = 2;

/**
 * Subcommand `e2ed-ai test <aiRunId> [--explore] <test files...>`: runs tests by the pack `autotests/packs/ai.ts`,
 * waits for the end of e2ed, moves its reports to the directory of the AI pipeline run and prints summary.
 * @internal
 */
export const test = async (args: readonly string[]): Promise<number> => {
  const isExplore = args.includes(exploreFlag);
  const [aiRunId, ...testFiles] = args.filter((arg) => arg !== exploreFlag);

  if (aiRunId === undefined || testFiles.length === 0) {
    throw new E2edError(
      'Usage: e2ed-ai test <aiRunId> [--explore] <test files or globs...> (see "e2ed-ai help test")',
    );
  }

  const projectDirectory = getProjectDirectory(process.cwd());
  const runDirectory = getAiRunDirectory(projectDirectory, aiRunId);

  if (!existsSync(join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'packs', 'ai.ts'))) {
    throw new E2edError(
      `There is no pack "autotests/packs/ai.ts" in project "${projectDirectory}"`,
    );
  }

  const testFileGlobs = getTestFileGlobs(projectDirectory, testFiles);
  const number = readAiState(runDirectory).testsRuns.length + 1;
  const testsRunDirectory = join(
    runDirectory,
    `tests-${String(number).padStart(numberLength, '0')}`,
  );
  const outputPath = join(testsRunDirectory, 'output.log');
  const startedAt = new Date();

  mkdirSync(testsRunDirectory, {recursive: true});

  process.stdout.write(
    `Tests run ${number}${isExplore ? ' (explore mode)' : ''} started; e2ed output: "${outputPath}"\n`,
  );

  const exitCode = await runE2edForAi({
    aiRunId,
    isExplore,
    outputPath,
    projectDirectory,
    testFileGlobs,
  });
  const endedAt = new Date();
  const {liteReportPath, logPath, reportPath} = moveAiReports(projectDirectory, testsRunDirectory);
  const {lines, statusCounts} = await getTestsRunResult({
    liteReportPath,
    logPath,
    outputPath,
    reportPath,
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

  updateAiState(runDirectory, (state) => ({...state, testsRuns: [...state.testsRuns, testsRun]}));

  process.stdout.write(
    [
      `Tests run ${number} ended in ${Math.round(durationInMs / 1000)} s with exit code ${String(exitCode)}`,
      ...lines,
      '',
    ].join('\n'),
  );

  return exitCode ?? 1;
};
