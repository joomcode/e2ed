import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';

import {getE2edDirectory} from './getE2edDirectory';

type Options = Readonly<{
  aiRunId: string;
  isExplore: boolean;
  outputPath: string;
  projectDirectory: string;
  testFileGlobs: readonly string[];
}>;

const bindMessageRegExp =
  /Browser of test "(.*)" with status "(\w+)" is bound as "([^"]+)" for exploration/;
const notBoundMessageRegExp =
  /Cannot bind browser of test "(.*)" for exploration: ("(?:[^"\\]|\\.)*")/;
const statusMessageRegExp =
  /Test "(.*)" ended with status "(\w+)" in explore mode(?:; error of the test: ("(?:[^"\\]|\\.)*"))?/;
const exploreVariableName = 'E2ED_EXPLORE';
const signals = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

/**
 * Get line about status of test or about its browser bound for exploration,
 * by the line of e2ed output (or `undefined`, if the line is not about them).
 */
const getExploreLine = (aiRunId: string, line: string): string | undefined => {
  const statusMatch = statusMessageRegExp.exec(line);

  if (statusMatch !== null) {
    const [, name, status, errorJson] = statusMatch;
    const error = errorJson === undefined ? '' : `: ${String(JSON.parse(errorJson))}`;

    return `Test "${name}" ${status}${error}\n`;
  }

  const notBoundMatch = notBoundMessageRegExp.exec(line);

  if (notBoundMatch !== null) {
    const [, name, errorJson] = notBoundMatch;

    return `Browser of test "${name}" was not bound for exploration (${String(JSON.parse(errorJson ?? '""'))}): the test ends without exploration\n`;
  }

  const bindMatch = bindMessageRegExp.exec(line);

  if (bindMatch === null) {
    return undefined;
  }

  const [, name, status, bindName] = bindMatch;
  const attach = `e2ed-ai browser ${aiRunId} attach ${bindName}`;
  const command = `e2ed-ai browser ${aiRunId} -s=${bindName}`;

  if (status === 'passed') {
    return `Browser of test "${name}" is ready for exploration: attach to it by "${attach}", then run playwright-cli commands by "${command} <command>"\n`;
  }

  return `Browser of test "${name}" (${status}) shows the page at the moment of the error: do not explore it, only look at it if it helps. The run waits until its page is closed: attach to it by "${attach}", close the page by "${command} tab-close", then diagnose the error by the summary of the run\n`;
};

/**
 * Runs e2ed with the pack `autotests/packs/ai.ts` for the specified tests,
 * writes all its output to file, and in explore mode prints statuses of tests and commands
 * for attaching to their browsers.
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

  e2edProcess.stdout.on('data', (data: Buffer) => {
    output.write(data);

    const lines = (lastLinePart + String(data)).split('\n');

    lastLinePart = lines.pop() ?? '';

    for (const line of lines) {
      const exploreLine = getExploreLine(aiRunId, line);

      if (exploreLine !== undefined) {
        process.stdout.write(exploreLine);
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
