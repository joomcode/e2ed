import {execFileSync, spawnSync} from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';

type Options = Readonly<{env?: Readonly<Record<string, string>>; timeoutInMs?: number}>;

type Result = Readonly<{exitCode: number | null; stderr: string; stdout: string}>;

/* eslint-disable @typescript-eslint/naming-convention */
const noAgentSession: Readonly<Record<string, string>> = {
  CLAUDE_CODE_SESSION_ID: '',
  CODEX_THREAD_ID: '',
};
/* eslint-enable @typescript-eslint/naming-convention */

const processingCheckIntervalInMs = 50;
const processingTimeoutInMs = 15_000;

/**
 * Code of the project script `processJournal.mjs`: writes its argument to the file `journal-runs.txt`,
 * and fails, if there is the file `fail-journal`.
 */
const processJournalCode = `import {appendFileSync, existsSync} from 'node:fs';

appendFileSync('journal-runs.txt', process.argv[2] + '\\n');

if (existsSync('fail-journal')) {
  console.error('no access');
  process.exitCode = 3;
}
`;

/**
 * Absolute path to the directory of installed `e2ed`.
 */
export const e2edDirectory: string = dirname(require.resolve('e2ed/package.json'));

/**
 * Creates temporary project for AI pipeline tests: with `autotests` directory, spec
 * `autotests/specs/feature/main.feature`, script `processJournal.mjs` and `e2ed` in `node_modules` (symlink to installed `e2ed`).
 */
export const createAiProject = (parentDirectory: string = tmpdir()): string => {
  const projectDirectory = mkdtempSync(join(parentDirectory, 'e2ed-ai-'));

  mkdirSync(join(projectDirectory, 'node_modules'));
  symlinkSync(e2edDirectory, join(projectDirectory, 'node_modules', 'e2ed'), 'junction');

  for (const directory of ['ai', 'docs/nested', 'scripts', 'specs/feature']) {
    mkdirSync(join(projectDirectory, 'autotests', directory), {recursive: true});
  }

  writeFileSync(join(projectDirectory, 'autotests/specs/feature/main.feature'), 'Feature: Main\n');
  writeFileSync(join(projectDirectory, 'autotests/scripts/processJournal.mjs'), processJournalCode);

  return projectDirectory;
};

/**
 * Reads events of the journal of AI pipeline run.
 */
export const readJournal = (runDirectory: string): readonly Readonly<Record<string, unknown>>[] =>
  readFileSync(join(runDirectory, 'events.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as Readonly<Record<string, unknown>>);

/**
 * Removes temporary project (its background processes may still write to it).
 */
export const removeAiProject = (projectDirectory: string): void =>
  rmSync(projectDirectory, {force: true, maxRetries: 5, recursive: true});

/**
 * Waits for the end of the background processing of the journal of AI pipeline run.
 */
export const waitForJournalProcessing = async (runDirectory: string): Promise<void> => {
  const endTimeInMs = Date.now() + processingTimeoutInMs;

  while (existsSync(join(runDirectory, 'journalProcessing.lock')) && Date.now() < endTimeInMs) {
    await new Promise((resolve) => {
      setTimeout(resolve, processingCheckIntervalInMs);
    });
  }
};

/**
 * Runs Node.js with arguments in the specified directory (with additional environment variables),
 * as if it is not run by an agent (the tests themselves may be run by an agent);
 * after the timeout (if any), the process is stopped by `SIGTERM`.
 */
export const runNode = (
  cwd: string,
  args: readonly string[],
  {env, timeoutInMs}: Options = {},
): Result => {
  const {status, stderr, stdout} = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    env: {...process.env, ...noAgentSession, ...env},
    timeout: timeoutInMs,
  });

  return {exitCode: status, stderr, stdout};
};

/**
 * Runs git command in the specified directory; returns its output.
 */
export const runGit = (cwd: string, ...args: readonly string[]): string =>
  execFileSync('git', ['-c', 'user.name=e2ed', '-c', 'user.email=e2ed@example.com', ...args], {
    cwd,
    encoding: 'utf8',
  });

/**
 * Runs `e2ed-ai` in the specified directory exactly as AI pipeline runs it.
 */
export const runAi = (cwd: string, ...args: readonly string[]): Result =>
  runNode(cwd, ['-e', "require('e2ed/bin/ai')", '--', ...args]);
