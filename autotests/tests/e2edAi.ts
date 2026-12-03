/* eslint-disable max-lines */

import {spawnSync} from 'node:child_process';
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

import {test} from 'autotests';
import {expect} from 'e2ed';
import {getFullTestRunsSummary, readHtmlReport} from 'e2ed/utils';

import type {FullTestRun} from 'e2ed/types';

type Result = Readonly<{exitCode: number | null; stderr: string; stdout: string}>;

const e2edDirectory = dirname(require.resolve('e2ed/package.json'));

/**
 * Creates temporary project with `autotests` directory and `e2ed` in `node_modules`.
 */
const createProject = (): string => {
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
 * Runs `e2ed-ai` in the specified directory exactly as AI pipeline runs it.
 */
const runAi = (cwd: string, ...args: readonly string[]): Result => {
  const {status, stderr, stdout} = spawnSync(
    process.execPath,
    ['-e', "require('e2ed/bin/ai')", '--', ...args],
    {cwd, encoding: 'utf8'},
  );

  return {exitCode: status, stderr, stdout};
};

/**
 * Creates text of HTML report with test runs (in the format of `JsonData` component).
 */
const createHtmlReport = (fullTestRuns: readonly object[]): string =>
  [
    '<!DOCTYPE html><html><body>',
    '<script class="e2edJsonReportData" type="application/json">',
    JSON.stringify(fullTestRuns),
    '</script><script class="e2edJsonReportData" type="application/json">',
    JSON.stringify({apiStatistics: {pages: {}, requests: {}, resources: {}}}),
    '</script></body></html>',
  ].join('');

/* eslint-disable sort-keys */

/**
 * Creates test run with keys in the order of HTML report (`mainParams` is the first, `status` is the last).
 */
const createTestRun = (name: string, status: string, runError?: string): object => ({
  mainParams: name,
  filePath: `autotests/tests/${name}.ts`,
  logEvents: [],
  name,
  options: {meta: {testId: '1'}},
  retryIndex: 1,
  runError,
  status,
});

/* eslint-enable sort-keys */

// eslint-disable-next-line max-lines-per-function, max-statements
test('e2ed-ai command works correctly', {meta: {testId: '51'}}, async () => {
  const projectDirectory = createProject();
  const specDirectory = join(projectDirectory, 'autotests/specs/feature');

  try {
    const help = runAi(specDirectory, 'help');

    await expect(
      help.exitCode === 0 &&
        ['browser', 'doc', 'help', 'start', 'state', 'test'].every((name) =>
          help.stdout.includes(`e2ed-ai ${name}`),
        ),
      'help describes all subcommands',
    ).ok();

    await expect(runAi(specDirectory, 'unknown').stderr, 'unknown subcommand is an error').contains(
      'Unknown subcommand "unknown"',
    );

    const baseDoc = runAi(specDirectory, 'doc', 'reviewer');

    await expect(
      baseDoc.exitCode === 0 && baseDoc.stdout.includes('consists of 1 layer: base instructions'),
      'doc without additions prints only base layer',
    ).ok();

    await expect(
      runAi(specDirectory, 'doc', 'unknown').stderr,
      'doc with unknown name is an error with available documents',
    ).contains('available documents: code-rules, e2ed-ai, implementer, locators, playwright-cli');

    writeFileSync(
      join(projectDirectory, 'autotests/ai/reviewer.md'),
      'Project rule.\n<!-- e2ed-ai include: ../docs/shared.md -->\n',
    );
    writeFileSync(
      join(projectDirectory, 'autotests/docs/shared.md'),
      'Shared rule.\n<!-- e2ed-ai include: nested/inner.md -->\n',
    );
    writeFileSync(join(projectDirectory, 'autotests/docs/nested/inner.md'), 'Inner rule.\n');
    writeFileSync(join(projectDirectory, 'autotests/ai/reviewer.local.md'), 'Local rule.\n');
    writeFileSync(join(projectDirectory, 'autotests/ai/renamed.md'), 'Unused rule.\n');

    const fullDoc = runAi(specDirectory, 'doc', 'reviewer');
    const positions = [
      'Layer 1 of 3',
      'Project rule.',
      'Shared rule.',
      'Inner rule.',
      'Local rule.',
    ].map((text) => fullDoc.stdout.indexOf(text));

    await expect(
      positions.every((position, index) => position > (positions[index - 1] ?? -1)),
      'doc prints base, project and local layers in order with expanded includes',
    ).ok();

    await expect(fullDoc.stderr, 'doc warns about unused additions').contains(
      'file "autotests/ai/renamed.md" is not used',
    );

    writeFileSync(
      join(projectDirectory, 'autotests/docs/nested/inner.md'),
      '<!-- e2ed-ai include: ../shared.md -->\n',
    );

    await expect(
      runAi(specDirectory, 'doc', 'reviewer').stderr,
      'cyclic include is an error',
    ).contains('Cyclic include of "../shared.md"');

    writeFileSync(
      join(projectDirectory, 'autotests/docs/nested/inner.md'),
      '<!-- e2ed-ai include: absent.md -->\n',
    );

    await expect(
      runAi(specDirectory, 'doc', 'reviewer').stderr,
      'include of absent file is an error',
    ).contains('File "absent.md" included in');

    await expect(
      runAi(specDirectory, 'doc', 'playwright-cli').stdout,
      'base layer of playwright-cli document is the skill from Playwright',
    ).contains('name: playwright-cli');

    const start = JSON.parse(runAi(specDirectory, 'start', 'main.feature').stdout) as Readonly<{
      aiRunId: string;
      isFirstRunInProject: boolean;
      isResumed: boolean;
      runDirectory: string;
      specPath: string;
      state: Readonly<{playwrightVersion: string; status: string}>;
    }>;

    await expect(
      [start.isFirstRunInProject, start.isResumed, start.specPath, start.state.status],
      'start creates new run on the first run in the project',
    ).eql([true, false, 'autotests/specs/feature/main.feature', 'running']);

    await expect(
      existsSync(join(projectDirectory, 'autotests/ai/e2ed-ai.local.md')) &&
        existsSync(join(start.runDirectory, 'state.json')),
      'start creates local additions and state of the run',
    ).ok();

    const {aiRunId} = start;
    const resumed = JSON.parse(
      runAi(specDirectory, 'start', 'main.feature').stdout,
    ) as typeof start;

    await expect(
      [resumed.aiRunId, resumed.isFirstRunInProject, resumed.isResumed],
      'start continues the unfinished run',
    ).eql([aiRunId, false, true]);

    runAi(specDirectory, 'state', aiRunId, 'set', 'phase', 'F1');
    runAi(specDirectory, 'state', aiRunId, 'append', 'answers', '{"answer":"yes"}');
    runAi(specDirectory, 'state', aiRunId, 'set', 'note', 'text');
    runAi(specDirectory, 'state', aiRunId, 'delete', 'note');

    const state = JSON.parse(runAi(specDirectory, 'state', aiRunId).stdout) as Readonly<
      Record<string, unknown>
    >;

    await expect(
      [state['phase'], state['answers'], 'note' in state],
      'state sets, appends and deletes fields',
    ).eql(['F1', [{answer: 'yes'}], false]);

    await expect(
      [
        runAi(specDirectory, 'state', aiRunId, 'set', 'specPath', 'x').stderr,
        runAi(specDirectory, 'state', aiRunId, 'set', 'status', 'done').stderr,
      ].join('\n'),
      'state does not change managed fields and invalid status',
    ).match(/managed by e2ed-ai[\s\S]*Invalid status "done"/);

    runAi(specDirectory, 'state', aiRunId, 'set', 'status', 'finished');

    const newRun = JSON.parse(runAi(specDirectory, 'start', 'main.feature').stdout) as typeof start;

    await expect(
      newRun.aiRunId !== aiRunId && !newRun.isResumed,
      'start creates new run, if previous run is finished',
    ).ok();

    await expect(
      runAi(specDirectory, 'test', aiRunId, 'main.ts').stderr,
      'test requires the pack ai.ts',
    ).contains('There is no pack "autotests/packs/ai.ts"');

    const browserVersion = runAi(specDirectory, 'browser', aiRunId, '--version');

    await expect(
      browserVersion.exitCode === 0 &&
        browserVersion.stdout.includes(start.state.playwrightVersion),
      'browser runs playwright-cli from Playwright of e2ed',
    ).ok();

    const reportPath = join(projectDirectory, 'report.html');

    writeFileSync(
      reportPath,
      createHtmlReport([
        createTestRun('first', 'passed'),
        createTestRun(
          'second',
          'failed',
          "E2edError {\n  message: 'Caught an error in step \"Open page\"',\n  params: {\n    cause: 'TimeoutError: page.goto: Timeout 5000ms exceeded.\\n' +\n      'Call log:\\n'\n  }\n}",
        ),
      ]),
    );

    const {apiStatistics, error, fullTestRuns} = await readHtmlReport(reportPath);

    await expect(
      [fullTestRuns.length, apiStatistics !== undefined, error],
      'readHtmlReport reads test runs and API statistics',
    ).eql([2, true, undefined]);

    await expect(
      getFullTestRunsSummary(fullTestRuns as readonly FullTestRun[]),
      'getFullTestRunsSummary prints counts and short errors of failed runs',
    ).eql(
      [
        'Test runs: 2 (failed: 1, passed: 1)',
        '- failed (retry 1): autotests/tests/second.ts, test "second": Caught an error in step "Open page" (cause: TimeoutError: page.goto: Timeout 5000ms exceeded.)',
      ].join('\n'),
    );

    await expect(
      readFileSync(join(start.runDirectory, 'state.json'), 'utf8'),
      'state is saved to state.json',
    ).contains('"status": "finished"');
  } finally {
    rmSync(projectDirectory, {force: true, recursive: true});
  }
});
