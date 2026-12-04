import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';

// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {AI_TEST_FILE_GLOBS_VARIABLE_NAME} from '../../constants/ai';

import {getE2edDirectory} from './getE2edDirectory';

type Options = Readonly<{
  aiRunId: string;
  isExplore: boolean;
  outputPath: string;
  projectDirectory: string;
  testFileGlobs: readonly string[];
}>;

const bindMessageRegExp = /Browser of test "(.*)" is bound as "([^"]+)" for exploration/;
const exploreVariableName = 'E2ED_EXPLORE';
const signals = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

/**
 * Runs e2ed with the pack `autotests/packs/ai.ts` for the specified tests,
 * writes all its output to file, and prints commands for attaching to browsers in explore mode.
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
        [AI_TEST_FILE_GLOBS_VARIABLE_NAME]: JSON.stringify(testFileGlobs),
        [exploreVariableName]: isExplore ? aiRunId : '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let lastLinePart = '';

  e2edProcess.stdout.on('data', (data: Buffer) => {
    output.write(data);

    const lines = (lastLinePart + String(data)).split('\n');

    lastLinePart = lines.pop() ?? '';

    for (const line of lines) {
      const match = bindMessageRegExp.exec(line);

      if (match !== null) {
        process.stdout.write(
          `Browser of test "${match[1]}" is ready for exploration: attach to it by "e2ed-ai browser ${aiRunId} attach ${match[2]}", then run playwright-cli commands by "e2ed-ai browser ${aiRunId} -s=${match[2]} <command>"\n`,
        );
      }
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

      output.end(() => resolve(exitCode));
    });
  });
};
