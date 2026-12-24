import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';

type Options = Readonly<{env?: Readonly<Record<string, string>>; timeoutInMs?: number}>;

type Result = Readonly<{exitCode: number | null; stderr: string; stdout: string}>;

/**
 * Absolute path to the directory of installed `e2ed`.
 */
export const e2edDirectory: string = dirname(require.resolve('e2ed/package.json'));

/**
 * Creates temporary project for AI pipeline tests: with `autotests` directory, spec
 * `autotests/specs/feature/main.feature` and `e2ed` in `node_modules` (symlink to installed `e2ed`).
 */
export const createAiProject = (): string => {
  const projectDirectory = mkdtempSync(join(tmpdir(), 'e2ed-ai-'));

  mkdirSync(join(projectDirectory, 'node_modules'));
  symlinkSync(e2edDirectory, join(projectDirectory, 'node_modules', 'e2ed'), 'junction');

  for (const directory of ['ai', 'docs/nested', 'specs/feature']) {
    mkdirSync(join(projectDirectory, 'autotests', directory), {recursive: true});
  }

  writeFileSync(join(projectDirectory, 'autotests/specs/feature/main.feature'), 'Feature: Main\n');

  return projectDirectory;
};

/**
 * Runs Node.js with arguments in the specified directory (with additional environment variables);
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
    env: {...process.env, ...env},
    timeout: timeoutInMs,
  });

  return {exitCode: status, stderr, stdout};
};

/**
 * Runs `e2ed-ai` in the specified directory exactly as AI pipeline runs it.
 */
export const runAi = (cwd: string, ...args: readonly string[]): Result =>
  runNode(cwd, ['-e', "require('e2ed/bin/ai')", '--', ...args]);
