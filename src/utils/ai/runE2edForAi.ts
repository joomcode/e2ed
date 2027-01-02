import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';

import {NOT_PUBLISHED_AT_END_OF_RUN_REASON} from './constants';
import {getE2edDirectory} from './getE2edDirectory';
import {getExploreLine, getNotPublishedLine} from './getExploreLine';

type Options = Readonly<{
  aiRunId: string;
  isExplore: boolean;
  origin: string | undefined;
  outputPath: string;
  projectDirectory: string;
  /**
   * Signal, by which the run is stopped softly (with its reports), because nobody needs it any more.
   */
  signal: AbortSignal;
  stopBeforeStep: string | undefined;
  testFileGlobs: readonly string[];
}>;

const signals = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

/**
 * Runs e2ed with the pack `autotests/packs/ai.ts` for the specified tests (and the origin of the application, if any),
 * writes all its output to file, and in explore mode prints statuses of tests and commands
 * for attaching to their browsers, and, at the end of the run, the tests to explore whose browsers
 * were not published (for any reason: an error of binding, a crash of the worker of the test).
 * Resolves with exit code of e2ed (`null`, if e2ed was killed by signal).
 * @internal
 */
export const runE2edForAi = ({
  aiRunId,
  isExplore,
  origin,
  outputPath,
  projectDirectory,
  signal: abortSignal,
  stopBeforeStep,
  testFileGlobs,
}: Options): Promise<number | null> => {
  const output = createWriteStream(outputPath);
  /* eslint-disable @typescript-eslint/naming-convention */
  const env = {
    ...process.env,
    ...(origin === undefined ? undefined : {E2ED_ORIGIN: origin}),
    E2ED_EXPLORE: isExplore ? aiRunId : '',
    E2ED_EXPLORE_STOP_BEFORE_STEP: stopBeforeStep ?? '',
    E2ED_TEST_FILE_GLOBS: JSON.stringify(testFileGlobs),
  };
  /* eslint-enable @typescript-eslint/naming-convention */
  const e2edProcess = spawn(
    process.execPath,
    [join(getE2edDirectory(), 'bin', 'localEntrypoint.js'), 'autotests/packs/ai.ts'],
    {
      cwd: projectDirectory,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let lastLinePart = '';
  const testsToExplore = new Set<string>();

  const processLine = (line: string): void => {
    if (!isExplore) {
      return;
    }

    const exploreLine = getExploreLine({aiRunId, line, stopBeforeStep, testsToExplore});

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

  abortSignal.addEventListener('abort', () => forwardSignal('SIGTERM'), {once: true});

  return new Promise((resolve, reject) => {
    e2edProcess.on('error', reject);
    e2edProcess.on('close', (exitCode) => {
      for (const signal of signals) {
        process.off(signal, forwardSignal);
      }

      processLine(lastLinePart);

      for (const name of testsToExplore) {
        process.stdout.write(getNotPublishedLine(name, NOT_PUBLISHED_AT_END_OF_RUN_REASON));
      }

      output.end(() => resolve(exitCode));
    });
  });
};
