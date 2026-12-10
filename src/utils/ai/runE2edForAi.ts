import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';

import {NOT_PUBLISHED_AT_END_OF_RUN_REASON} from './constants';
import {getE2edDirectory} from './getE2edDirectory';
import {
  getExploreLine,
  getNotPublishedLine,
  updatePassedTestsWithoutBrowser,
} from './getExploreLine';

type Options = Readonly<{
  aiRunId: string;
  isExplore: boolean;
  outputPath: string;
  projectDirectory: string;
  testFileGlobs: readonly string[];
}>;

const exploreVariableName = 'E2ED_EXPLORE';
const signals = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

/**
 * Runs e2ed with the pack `autotests/packs/ai.ts` for the specified tests,
 * writes all its output to file, and in explore mode prints statuses of tests and commands
 * for attaching to their browsers, and, at the end of the run, the passed tests whose browsers
 * were not published (for any reason: an error of binding, a crash of the worker of the test).
 * Resolves with exit code of e2ed (`null`, if e2ed was killed by signal).
 * @internal
 */
export const runE2edForAi = ({
  aiRunId,
  isExplore,
  outputPath,
  projectDirectory,
  testFileGlobs,
}: Options): Promise<number | null> => {
  const output = createWriteStream(outputPath);
  const e2edProcess = spawn(
    process.execPath,
    [join(getE2edDirectory(), 'bin', 'localEntrypoint.js'), 'autotests/packs/ai.ts'],
    {
      cwd: projectDirectory,
      env: {
        ...process.env,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        E2ED_TEST_FILE_GLOBS: JSON.stringify(testFileGlobs),
        [exploreVariableName]: isExplore ? aiRunId : '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let lastLinePart = '';
  const passedTestsWithoutBrowser = new Set<string>();

  const processLine = (line: string): void => {
    if (!isExplore) {
      return;
    }

    updatePassedTestsWithoutBrowser(line, passedTestsWithoutBrowser);

    const exploreLine = getExploreLine(aiRunId, line);

    if (exploreLine !== undefined) {
      process.stdout.write(exploreLine);
    }
  };

  e2edProcess.stdout.on('data', (data: Buffer) => {
    output.write(data);

    const lines = (lastLinePart + String(data)).split('\n');

    lastLinePart = lines.pop() ?? '';

    for (const line of lines) {
      processLine(line);
    }
  });
  e2edProcess.stderr.on('data', (data: Buffer) => output.write(data));

  const forwardSignal = (signal: NodeJS.Signals): void => {
    e2edProcess.kill(signal);
  };

  for (const signal of signals) {
    process.on(signal, forwardSignal);
  }

  return new Promise((resolve, reject) => {
    e2edProcess.on('error', reject);
    e2edProcess.on('close', (exitCode) => {
      for (const signal of signals) {
        process.off(signal, forwardSignal);
      }

      processLine(lastLinePart);

      for (const name of passedTestsWithoutBrowser) {
        process.stdout.write(getNotPublishedLine(name, NOT_PUBLISHED_AT_END_OF_RUN_REASON));
      }

      output.end(() => resolve(exitCode));
    });
  });
};
