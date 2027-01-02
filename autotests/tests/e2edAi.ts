/* eslint-disable max-lines */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join, relative} from 'node:path';
import {gunzipSync} from 'node:zlib';

import {test} from 'autotests';
import {
  createAiProject,
  readJournal,
  removeAiProject,
  runAi,
  runGit,
  runNode,
  waitForJournalProcessing,
} from 'autotests/utils';
import * as e2edRoot from 'e2ed';
import {expect} from 'e2ed';
import * as e2edActions from 'e2ed/actions';
import {getFullTestRunsSummary, getResponsesTimeline, readHtmlReport} from 'e2ed/utils';

import type {FullTestRun} from 'e2ed/types';

/**
 * Sections of metrics of AI pipeline run.
 */
type AnyMetrics = Readonly<Record<string, Readonly<Record<string, unknown>> | undefined>>;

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
const createTestRun = ({
  logEvents = [],
  name,
  runError,
  status,
}: Readonly<{
  logEvents?: readonly object[];
  name: string;
  runError?: string;
  status: string;
}>): object => ({
  mainParams: name,
  filePath: `autotests/tests/${name}.ts`,
  logEvents,
  name,
  options: {meta: {testId: '1'}},
  retryIndex: 1,
  runError,
  status,
});

/* eslint-enable sort-keys */

const entityId = '0123456789abcdef01234567';
const firstEventsCount = 7;
const scriptExitCode = 7;
const waitingTimeoutInMs = 2_000;

/**
 * Code of the process that runs `e2ed-ai` with its arguments and soon ends without waiting for it (like a closed session).
 */
const closedSessionCode = `const args = ['-e', "require('e2ed/bin/ai')", '--', ...process.argv.slice(1)];

require('node:child_process').spawn(process.execPath, args, {detached: true, stdio: 'ignore'}).unref();
setTimeout(() => {}, 1_000);
`;

/**
 * Number of simultaneous changes of the state of AI pipeline run.
 */
const stateChangesCount = 10;

/**
 * Code of the process that changes the state of AI pipeline run by several simultaneous commands `e2ed-ai state`.
 */
const stateChangesCode = `const [, aiRunId] = process.argv;

for (let index = 0; index < ${stateChangesCount}; index += 1) {
  const args = ['-e', "require('e2ed/bin/ai')", '--', 'state', aiRunId, 'append', 'changes', String(index)];

  require('node:child_process').spawn(process.execPath, args, {stdio: 'ignore'});
}
`;

/**
 * Code of the project script, which prints its arguments, environment variables and current directory.
 */
const scriptCode = `import {writeSync} from 'node:fs';

const {E2ED_AI_FIRST, E2ED_AI_SECOND} = process.env;

writeSync(1, JSON.stringify([process.argv.slice(2), E2ED_AI_FIRST, E2ED_AI_SECOND, process.cwd()]));
setTimeout(() => writeSync(2, 'warning'), 50);
process.exitCode = ${scriptExitCode};
`;

/**
 * Get UTC time in milliseconds by the time of day (on the same day).
 */
const getTimeInMs = (timeOfDay: string): number => Date.parse(`2026-12-04T${timeOfDay}Z`);

/**
 * Creates log event of HTML report.
 */
const createLogEvent = ({
  children = [],
  message,
  payload,
  time,
}: Readonly<{
  children?: readonly object[];
  message: string;
  payload?: object;
  time: string;
}>): object => ({children, endTime: undefined, message, payload, time: getTimeInMs(time), type: 1});

/**
 * Log events with responses: own request of the test, responses of the page
 * (one of them is the same as the response of the test) and backend error.
 */
const logEventsWithResponses: readonly object[] = [
  createLogEvent({
    message: 'Got a response to the request',
    payload: {
      response: {
        completionTimeInMs: getTimeInMs('10:00:00.100'),
        duration: '5ms',
        request: {method: 'GET', url: `https://api.test/users/${entityId}`},
        responseBody: {id: entityId},
        responseHeaders: {},
        statusCode: 200,
      },
      retry: '1/5',
    },
    time: '10:00:00.000',
  }),
  createLogEvent({
    children: [
      createLogEvent({
        message: 'Got a backend responses to log',
        payload: {
          backendResponses: [
            {duration: '3ms', statusCode: 200, url: `https://api.test/users/${entityId}`},
            {duration: '7ms', statusCode: 404, url: 'https://app.test/missing'},
          ],
        },
        time: '10:00:00.200',
      }),
    ],
    message: 'Open page',
    time: '10:00:00.150',
  }),
  createLogEvent({
    message: 'Got a backend response (500) with error on https://api.test/fail',
    payload: {duration: '9ms', responseBody: {error: 'boom'}},
    time: '10:00:00.300',
  }),
];

const responseOfSecondTest = createLogEvent({
  message: 'Wait for response',
  payload: {
    response: {
      completionTimeInMs: getTimeInMs('10:00:00.050'),
      duration: '2ms',
      request: {method: 'POST', url: 'https://api.test/users'},
      responseHeaders: {},
      statusCode: 201,
    },
  },
  time: '10:00:00.000',
});

/**
 * Asserts the data that AI pipeline run saves from git: snapshot of the start and patches with changes of the project.
 */
// eslint-disable-next-line max-lines-per-function, max-statements
const assertGitData = async (): Promise<void> => {
  const parentDirectory = mkdtempSync(join(tmpdir(), 'e2ed-ai-git-'));
  const repositoryDirectory = join(parentDirectory, 'repository');

  mkdirSync(repositoryDirectory);

  try {
    // the path to the project goes through a symbolic link (like the temporary directory on macOS)
    const linkDirectory = join(parentDirectory, 'link');

    symlinkSync(repositoryDirectory, linkDirectory, 'junction');

    const projectDirectory = createAiProject(linkDirectory);
    const specPath = join(projectDirectory, 'autotests/specs/feature/main.feature');
    const image = Buffer.from('\0\u0001\0');

    writeFileSync(
      join(repositoryDirectory, '.gitignore'),
      'node_modules\n*.local.md\njournal-runs.txt\n',
    );
    runGit(repositoryDirectory, 'init', '--quiet');
    runGit(repositoryDirectory, 'add', '.');
    runGit(repositoryDirectory, 'commit', '--quiet', '--message=Initial');
    writeFileSync(join(repositoryDirectory, 'outside.txt'), '');

    const indexPath = join(repositoryDirectory, '.git/index');
    const index = readFileSync(indexPath);
    const objectsCount = runGit(repositoryDirectory, 'count-objects');

    const {aiRunId, runDirectory} = JSON.parse(
      runNode(projectDirectory, ['-e', "require('e2ed/bin/ai')", '--', 'start', specPath], {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        env: {E2ED_AI_CONCURRENCY: '1', E2ED_TEST_TOKEN: 'secret'},
      }).stdout,
    ) as Readonly<{aiRunId: string; runDirectory: string}>;
    const environmentText = readFileSync(join(runDirectory, 'starts/01/environment.json'), 'utf8');
    const {e2edVariables, git} = JSON.parse(environmentText) as Readonly<{
      e2edVariables: Readonly<Record<string, string>>;
      git: Readonly<{changedFilesOutsideProject: readonly string[]; commit: string}>;
    }>;

    await expect(
      [
        readdirSync(join(runDirectory, 'starts/01')).sort(),
        git.commit,
        git.changedFilesOutsideProject,
        e2edVariables['E2ED_AI_CONCURRENCY'],
        e2edVariables['E2ED_TEST_TOKEN'],
        environmentText.includes('secret'),
        readFileSync(join(runDirectory, 'starts/01/spec.feature'), 'utf8'),
        readFileSync(join(runDirectory, 'starts/01/documents/reviewer.md'), 'utf8') ===
          runAi(projectDirectory, 'doc', 'reviewer').stdout,
        readJournal(runDirectory)[0]?.['snapshotPath'],
      ],
      'start saves the environment without secrets, the spec and the documents',
    ).eql([
      ['documents', 'environment.json', 'spec.feature'],
      runGit(repositoryDirectory, 'rev-parse', 'HEAD').trim(),
      ['outside.txt'],
      '1',
      '<hidden>',
      false,
      'Feature: Main\n',
      true,
      'starts/01',
    ]);

    runAi(projectDirectory, 'state', aiRunId, 'set', 'phase', 'F0');
    appendFileSync(specPath, '  Scenario: First\n');
    writeFileSync(join(projectDirectory, 'autotests/новый тест.ts'), 'export {};\n');
    writeFileSync(join(projectDirectory, 'autotests/image.png'), image);
    runAi(projectDirectory, 'state', aiRunId, 'set', 'phase', 'F1');
    runAi(projectDirectory, 'state', aiRunId, 'set', 'phase', 'F2');
    runAi(projectDirectory, 'start', specPath);

    const isRepositorySame =
      readFileSync(indexPath).equals(index) &&
      runGit(repositoryDirectory, 'count-objects') === objectsCount;

    // a human commits the changes during the run
    runGit(repositoryDirectory, 'add', basename(projectDirectory));
    runGit(repositoryDirectory, 'commit', '--quiet', '--message=Intermediate');
    appendFileSync(specPath, '  Scenario: Second\n');
    runAi(projectDirectory, 'state', aiRunId, 'set', 'status', 'finished');

    const phasePatch = readFileSync(join(runDirectory, 'patches/01-F0.patch'), 'utf8');
    const nextPhasePatch = readFileSync(join(runDirectory, 'patches/02-F2.patch'), 'utf8');

    await expect(
      [
        readdirSync(join(runDirectory, 'patches')).sort(),
        readdirSync(join(runDirectory, 'starts/02')).sort(),
        phasePatch.includes('+  Scenario: First'),
        phasePatch.includes('Scenario: Second'),
        phasePatch.includes('GIT binary patch'),
        phasePatch.includes('outside.txt') || phasePatch.includes('reports'),
        nextPhasePatch.includes('+  Scenario: Second'),
        nextPhasePatch.includes('+  Scenario: First') || nextPhasePatch.includes('image.png'),
        isRepositorySame,
      ],
      'patch of a phase has only the changes of this phase, without the content of binary files',
    ).eql([
      ['01-F0.patch', '02-F2.patch'],
      ['changes.patch', 'documents', 'environment.json', 'spec.feature'],
      true,
      false,
      false,
      false,
      true,
      false,
      true,
    ]);

    runGit(parentDirectory, 'clone', '--quiet', repositoryDirectory, 'copy');

    const copyDirectory = join(parentDirectory, 'copy');
    const projectCopyDirectory = join(copyDirectory, basename(projectDirectory));

    runGit(copyDirectory, 'checkout', '--quiet', git.commit);
    runGit(copyDirectory, 'apply', join(runDirectory, 'result.patch'));

    await expect(
      [
        readFileSync(join(projectCopyDirectory, 'autotests/specs/feature/main.feature'), 'utf8'),
        readFileSync(join(projectCopyDirectory, 'autotests/новый тест.ts'), 'utf8'),
        readFileSync(join(projectCopyDirectory, 'autotests/image.png')).equals(image),
      ],
      'result.patch has all changes since the start, with the committed ones, and is applied by git',
    ).eql(['Feature: Main\n  Scenario: First\n  Scenario: Second\n', 'export {};\n', true]);

    /**
     * Finds the event about the data from git that is not collected.
     */
    const findNotCollectedData = (): Readonly<Record<string, unknown>> | undefined =>
      readJournal(runDirectory).find(
        ({data, event}) => event === 'dataNotCollected' && data !== 'transcripts',
      );

    const hasNotCollectedData = findNotCollectedData() !== undefined;

    runGit(repositoryDirectory, 'checkout', '--quiet', '--orphan', 'rewritten');
    runGit(repositoryDirectory, 'commit', '--quiet', '--message=Rewritten');
    runAi(projectDirectory, 'state', aiRunId, 'set', 'phase', 'F3');

    const {data, error} = findNotCollectedData() ?? {};
    const resultPatch = readFileSync(join(runDirectory, 'result.patch'), 'utf8');

    await expect(
      [
        hasNotCollectedData,
        data,
        String(error).includes(`${git.commit} is not in the history of HEAD`),
        resultPatch.includes('+  Scenario: Second'),
        resultPatch.includes('+  Scenario: First'),
      ],
      'if the commit of the start is not in the history, only not committed changes are saved',
    ).eql([false, 'commit of the start for patches (HEAD is used)', true, true, false]);
  } finally {
    removeAiProject(parentDirectory);
  }
};

/**
 * Asserts the transcripts of agent sessions (of Claude Code and Codex) that AI pipeline run collects.
 */
// eslint-disable-next-line max-lines-per-function, max-statements
const assertTranscripts = async (): Promise<void> => {
  const projectDirectory = createAiProject();

  try {
    const specPath = join(projectDirectory, 'autotests/specs/feature/main.feature');
    const claudeDirectory = join(projectDirectory, 'claude');
    const sessionDirectory = join(claudeDirectory, 'projects/project/claude-session');
    const mainPath = `${sessionDirectory}.jsonl`;
    const codexPath = join(
      projectDirectory,
      'codex/sessions/2026/12/31/rollout-2026-12-31T10-00-00-codex-session.jsonl',
    );
    const hourInMs = 3_600_000;
    const oldTime = new Date(Date.now() - 2 * hourInMs);
    const recentTime = new Date(Date.now() - hourInMs).toISOString();

    const getLines = (records: readonly object[]): string =>
      records.map((record) => `${JSON.stringify(record)}\n`).join('');

    const recordsBeforeStart = getLines([
      {type: 'mode'},
      {message: {content: 'Another task'}, timestamp: oldTime.toISOString(), type: 'user'},
    ]);
    const recordsAfterStart = getLines([
      // line separator `\u2028` is not a separator of records
      {message: {content: '/e2ed-ai \u2028main'}, timestamp: recentTime, type: 'user'},
      {isMeta: true, message: {content: 'Skill'}, timestamp: recentTime, type: 'user'},
      {
        message: {content: [{content: 'Output', type: 'tool_result'}]},
        timestamp: recentTime,
        type: 'user',
      },
      {
        message: {content: 'Notification'},
        origin: {kind: 'task-notification'},
        timestamp: recentTime,
        type: 'user',
      },
      {
        isCompactSummary: true,
        message: {content: 'Summary'},
        timestamp: recentTime,
        type: 'user',
      },
    ]);
    const codexRecords = getLines([
      {payload: {id: 'codex-session'}, timestamp: recentTime, type: 'session_meta'},
      {payload: {type: 'task_started'}, timestamp: recentTime, type: 'event_msg'},
    ]);

    for (const [path, text] of [
      [mainPath, `${recordsBeforeStart}${recordsAfterStart}`],
      [join(sessionDirectory, 'subagents/agent-old.jsonl'), 'old'],
      [join(sessionDirectory, 'subagents/agent-new.jsonl'), 'new'],
      [join(sessionDirectory, 'subagents/agent-new.meta.json'), '{}'],
      [join(sessionDirectory, 'subagents/agent-new.prefix.json'), '{}'],
      [join(sessionDirectory, 'tool-results/result.txt'), 'result'],
      [codexPath, codexRecords],
    ] as const) {
      mkdirSync(dirname(path), {recursive: true});
      writeFileSync(path, text);
    }

    utimesSync(join(sessionDirectory, 'subagents/agent-old.jsonl'), oldTime, oldTime);

    /**
     * Runs `e2ed-ai` by the agent with the identifier of its session in the variable.
     */
    const runByAgent = (variableName: string, sessionId: string, ...args: string[]): string =>
      runNode(projectDirectory, ['-e', "require('e2ed/bin/ai')", '--', ...args], {
        env: {
          // eslint-disable-next-line @typescript-eslint/naming-convention
          CLAUDE_CONFIG_DIR: claudeDirectory,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          CODEX_HOME: join(projectDirectory, 'codex'),
          [variableName]: sessionId,
        },
      }).stdout;

    const claudeAgent = ['CLAUDE_CODE_SESSION_ID', 'claude-session'] as const;
    const codexAgent = ['CODEX_THREAD_ID', 'codex-session'] as const;
    const absentAgent = ['CLAUDE_CODE_SESSION_ID', 'absent-session'] as const;

    const {aiRunId, runDirectory} = JSON.parse(
      runByAgent(...claudeAgent, 'start', specPath),
    ) as Readonly<{aiRunId: string; runDirectory: string}>;
    const transcriptsDirectory = join(runDirectory, 'transcripts');

    const readTranscript = (path: string): string =>
      String(gunzipSync(readFileSync(join(transcriptsDirectory, path))));

    await expect(
      [
        readdirSync(join(transcriptsDirectory, 'claude-session'), {
          encoding: 'utf8',
          recursive: true,
        }).sort(),
        readTranscript('claude-session/main.jsonl.gz') === recordsAfterStart,
        readTranscript('claude-session/subagents/agent-new.jsonl.gz'),
      ],
      'the transcript of Claude Code is collected from the message of a human that started the run',
    ).eql([
      [
        'main.jsonl.gz',
        'subagents',
        'subagents/agent-new.jsonl.gz',
        'subagents/agent-new.meta.json.gz',
        'tool-results',
        'tool-results/result.txt.gz',
      ].map((path) => join(path)),
      true,
      'new',
    ]);

    const nextRecord = getLines([{message: {content: 'Next'}, type: 'assistant'}]);

    appendFileSync(mainPath, nextRecord);
    runByAgent(...claudeAgent, 'doc', 'reviewer');
    runByAgent(...absentAgent, 'doc', 'explore');
    runByAgent(...claudeAgent, 'state', aiRunId, 'set', 'phase', 'F0');
    runByAgent(...codexAgent, 'state', aiRunId, 'append', 'notes', 'text');
    await waitForJournalProcessing(runDirectory);
    runByAgent(...absentAgent, 'state', aiRunId, 'set', 'phase', 'F1');
    await waitForJournalProcessing(runDirectory);
    runByAgent(...absentAgent, 'state', aiRunId, 'set', 'phase', 'F2');
    runByAgent(...claudeAgent, 'state', aiRunId, 'set', 'status', 'finished');

    const mainTranscript = readTranscript('claude-session/main.jsonl.gz');

    appendFileSync(mainPath, nextRecord);
    runByAgent(...claudeAgent, 'doc', 'reviewer');
    runByAgent(...claudeAgent, 'state', aiRunId);
    await waitForJournalProcessing(runDirectory);

    const journal = readJournal(runDirectory);

    await expect(
      [
        mainTranscript === `${recordsAfterStart}${nextRecord}`,
        readTranscript('claude-session/main.jsonl.gz') === mainTranscript,
        readTranscript('codex-session/main.jsonl.gz') === codexRecords,
        journal[0]?.['agentSessionId'],
      ],
      'transcripts of all sessions are updated until the end of the run',
    ).eql([true, true, true, 'claude-session']);

    await expect(
      [
        journal
          .filter(({command, event}) => command === 'doc' && event === 'commandEnded')
          .map(({agentSessionId, args}) => [agentSessionId, args]),
        journal.filter(({data}) => String(data).startsWith('transcripts')).map(({data}) => data),
      ],
      'journal has commands without the run of its sessions, and an absent transcript is reported once',
    ).eql([[['claude-session', ['reviewer']]], ['transcripts/absent-session']]);
  } finally {
    removeAiProject(projectDirectory);
  }
};

/* eslint-disable @typescript-eslint/no-magic-numbers -- times of events and values of metrics */
/**
 * Asserts the metrics of AI pipeline run, calculated by its journal and transcripts.
 */
// eslint-disable-next-line max-lines-per-function, max-statements
const assertMetrics = async (): Promise<void> => {
  const projectDirectory = createAiProject();

  try {
    const specPath = join(projectDirectory, 'autotests/specs/feature/main.feature');
    const claudeSessionDirectory = join(projectDirectory, 'claude/projects/project/claude-session');
    const codexDirectory = join(projectDirectory, 'codex/sessions/2026/12/31');
    const testPath = 'autotests/tests/first.ts';

    /**
     * Get time by minutes from the start of the run.
     */
    const getTime = (minutes: number): string =>
      new Date(getTimeInMs('10:00:00.000') + minutes * 60_000).toISOString();

    const getLines = (records: readonly object[]): string =>
      records.map((record) => `${JSON.stringify(record)}\n`).join('');

    /* eslint-disable @typescript-eslint/naming-convention */
    const env = {
      CLAUDE_CODE_SESSION_ID: 'claude-session',
      CLAUDE_CONFIG_DIR: join(projectDirectory, 'claude'),
      CODEX_HOME: join(projectDirectory, 'codex'),
    };

    const getAnswer = (minutes: number, id: string, output: number): object => ({
      message: {
        content: [{type: 'tool_use'}],
        id,
        model: 'model',
        usage: {cache_read_input_tokens: 5, input_tokens: 1, output_tokens: output},
      },
      timestamp: getTime(minutes),
      type: 'assistant',
    });

    for (const [path, text] of [
      [
        `${claudeSessionDirectory}.jsonl`,
        getLines([
          {message: {content: '/e2ed-ai'}, timestamp: getTime(0), type: 'user'},
          getAnswer(2, 'first', 10),
          // the same answer of the model in the next record
          getAnswer(2, 'first', 10),
          getAnswer(9.5, 'second', 20),
          {
            message: {
              content: [
                {content: 'Permission for this was denied', is_error: true, type: 'tool_result'},
                {content: 'Exit code 1', is_error: true, type: 'tool_result'},
              ],
            },
            timestamp: getTime(9.6),
            type: 'user',
          },
        ]),
      ],
      [
        join(claudeSessionDirectory, 'subagents/agent-1.jsonl'),
        getLines([
          {message: {content: 'Brief'}, timestamp: getTime(9.1), type: 'user'},
          getAnswer(9.4, 'third', 30),
        ]),
      ],
      [
        join(claudeSessionDirectory, 'subagents/agent-1.meta.json'),
        JSON.stringify({agentType: 'e2ed-ai-reviewer', description: 'F12: review'}),
      ],
      [
        join(codexDirectory, 'rollout-2026-12-31T10-00-00-codex-session.jsonl'),
        getLines([
          {
            payload: {
              source: {subagent: {thread_spawn: {agent_role: 'e2ed-ai-implementer'}}},
            },
            timestamp: getTime(6.1),
            type: 'session_meta',
          },
          {
            payload: {
              model: 'gpt',
              usage: {cached_input_tokens: 60, input_tokens: 100, output_tokens: 7},
            },
            timestamp: getTime(6.2),
            type: 'token_usage_record',
          },
        ]),
      ],
    ] as const) {
      mkdirSync(dirname(path), {recursive: true});
      writeFileSync(path, text);
    }
    /* eslint-enable @typescript-eslint/naming-convention */

    const run = (...args: string[]): string =>
      runNode(projectDirectory, ['-e', "require('e2ed/bin/ai')", '--', ...args], {env}).stdout;

    const {aiRunId, runDirectory} = JSON.parse(run('start', specPath)) as Readonly<{
      aiRunId: string;
      runDirectory: string;
    }>;

    writeFileSync(
      join(projectDirectory, 'tests.json'),
      JSON.stringify({tests: [{scenario: 'First', testIdentifier: '1', testPath}]}),
    );
    run('state', aiRunId, 'set', 'tests', '--file', 'tests.json');
    await waitForJournalProcessing(runDirectory);

    const getTestsRunEvents = (
      number: number,
      minutes: number,
      data: Readonly<{durationInMs: number; exitCode: number; isExplore: boolean; status: string}>,
    ): readonly object[] => [
      {changesHash: 'hash', event: 'testsRunStarted', number, phase: 'F7', time: getTime(minutes)},
      {
        ...data,
        event: 'testsRunEnded',
        number,
        phase: data.isExplore ? 'F7' : 'F12',
        statusCounts: {[data.status]: 1},
        summary: data.exitCode === 0 ? [] : ['Pack error: 1 unsuccessful test'],
        testFileGlobs: [testPath],
        tests: [
          {
            ...data,
            filePath: testPath,
            name: 'First',
            pageOpenings: [
              {
                durationInMs: data.durationInMs,
                isByApplication: false,
                isFailed: data.exitCode !== 0,
                page: 'MainPage',
                requestDurationInMs: 500,
                startedAt: getTime(minutes),
              },
            ],
            startedAt: getTime(minutes),
          },
        ],
        time: getTime(minutes + 1),
      },
    ];

    const getChange = (minutes: number, field: string, value: string): object => ({
      event: 'stateChanged',
      field,
      time: getTime(minutes),
      value,
    });

    // the journal of a run that began long ago
    writeFileSync(
      join(runDirectory, 'events.jsonl'),
      getLines([
        {agentSessionId: 'claude-session', event: 'runStarted', time: getTime(0)},
        getChange(1, 'phase', 'F0'),
        {event: 'devStandLine', text: 'starting: http://localhost', time: getTime(1)},
        {event: 'devStandLine', text: 'ready: http://localhost', time: getTime(1.5)},
        getChange(2, 'status', 'waitingForAnswer'),
        getChange(5, 'status', 'running'),
        getChange(6, 'phase', 'F7'),
        {
          agentSessionId: 'codex-session',
          args: [aiRunId, '--env', 'A=1', 'fastLint', 'file.ts'],
          command: 'script',
          durationInMs: 2_000,
          event: 'commandEnded',
          exitCode: 1,
          time: getTime(6.3),
        },
        ...getTestsRunEvents(1, 7, {
          durationInMs: 9_000,
          exitCode: 0,
          isExplore: true,
          status: 'passed',
        }),
        getChange(9, 'phase', 'F12'),
        ...getTestsRunEvents(2, 10, {
          durationInMs: 3_000,
          exitCode: 2,
          isExplore: false,
          status: 'failed',
        }),
        ...getTestsRunEvents(3, 12, {
          durationInMs: 1_000,
          exitCode: 0,
          isExplore: false,
          status: 'passed',
        }),
        // the session was closed
        {agentSessionId: 'claude-session', event: 'runContinued', time: getTime(20)},
        getChange(21, 'phase', 'F13'),
      ]),
    );
    mkdirSync(join(runDirectory, 'patches'), {recursive: true});
    writeFileSync(
      join(runDirectory, 'patches/01-F12.patch'),
      'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1,2 @@\n-old\n+new\n+next\n',
    );
    run('state', aiRunId, 'set', 'status', 'finished');

    const metricsText = readFileSync(join(runDirectory, 'metrics.md'), 'utf8');
    const metrics = JSON.parse(
      readFileSync(join(runDirectory, 'metrics.json'), 'utf8'),
    ) as AnyMetrics;
    const minuteInMs = 60_000;

    await expect(
      [
        metrics['run']?.['isEnded'],
        metrics['run']?.['startsCount'],
        metrics['time']?.['waitingForHumanInMs'],
        metrics['time']?.['pausesInMs'],
        (metrics['time']?.['phases'] as readonly Readonly<Record<string, unknown>>[])
          .slice(0, -1)
          .map(({phase, workInMs}) => [phase, workInMs]),
      ],
      'metrics have the time of phases without waiting for a human and pauses',
    ).eql([
      true,
      2,
      3 * minuteInMs,
      7 * minuteInMs,
      [
        ['start', minuteInMs],
        ['F0', 2 * minuteInMs],
        ['F7', 3 * minuteInMs],
        ['F12', 5 * minuteInMs],
      ],
    ]);

    const {runs: _runs, ...testsRuns} = metrics['testsRuns'] ?? {};

    await expect(
      [testsRuns, metrics['tests'], metrics['pages'], metrics['devStand']?.['timesToReadyInMs']],
      'metrics have tests runs, tests, pages and the dev stand',
    ).eql([
      {
        count: 3,
        durationInMs: 13_000,
        exploreCount: 1,
        failedCount: 1,
        maxFailedInRow: 1,
        runsWithoutChangesCount: 2,
      },
      [
        {
          failedCount: 1,
          lastStatus: 'passed',
          maxDurationInMs: 3_000,
          medianDurationInMs: 2_000,
          runsCount: 2,
          scenario: 'First',
          testIdentifier: '1',
          testPath,
        },
      ],
      [
        {
          count: 3,
          failedCount: 1,
          firstDurationInMs: 9_000,
          isByApplication: false,
          maxDurationInMs: 9_000,
          nextMedianDurationInMs: 2_000,
          nextMedianRequestDurationInMs: 500,
          page: 'MainPage',
        },
      ],
      [minuteInMs / 2],
    ]);

    await expect(
      [
        (metrics['commands']?.['scripts'] as AnyMetrics)['fastLint'],
        metrics['changes']?.['afterReviewStart'],
        metrics['quality']?.['questionsCount'],
      ],
      'metrics have project scripts, changes of the code and signs of problems',
    ).eql([
      {count: 1, durationInMs: 2_000, failedCount: 1, maxDurationInMs: 2_000},
      {addedLines: 2, files: 1, removedLines: 1},
      1,
    ]);

    const agents = metrics['agents']?.['agents'] as readonly Readonly<Record<string, unknown>>[];

    await expect(
      [
        agents.map((agent) => [
          agent['role'],
          agent['phase'],
          agent['failedToolCallsCount'],
          agent['deniedToolCallsCount'],
          (agent['tokens'] as Readonly<Record<string, number>>)['output'],
        ]),
        metrics['agents']?.['reviewsCount'],
        (metrics['agents']?.['byModel'] as AnyMetrics)['gpt'],
        metrics['agents']?.['total'],
      ],
      'metrics have agents of Claude Code and Codex with their tokens, one answer of the model is counted once',
    ).eql([
      [
        ['orchestrator', 'start', 2, 1, 30],
        ['e2ed-ai-implementer', 'F7', 0, 0, 7],
        ['e2ed-ai-reviewer', 'F12', 0, 0, 30],
      ],
      1,
      {cacheRead: 60, cacheWrite: 0, input: 40, modelCalls: 1, output: 7},
      {cacheRead: 75, cacheWrite: 0, input: 43, modelCalls: 4, output: 67},
    ]);

    await expect(
      [
        metricsText.startsWith(`# Metrics of the pipeline run ${aiRunId}\n`),
        metricsText.includes('| F0 | 1 | 2m 0s | 0 | 0 | 10 | 0 |'),
        metricsText.includes('Not calculated'),
        readJournal(runDirectory).some(({data}) => String(data).startsWith('metrics')),
      ],
      'metrics.md has all sections',
    ).eql([true, true, false, false]);

    const logPath = join(runDirectory, 'devStand.log');

    writeFileSync(
      join(runDirectory, 'devStand.json'),
      JSON.stringify({logPath: relative(projectDirectory, logPath)}),
    );
    writeFileSync(
      logPath,
      [
        `[devStand] ${getTime(-2)} starting the server (attempt 1): node server.js`,
        `${getTime(-1)} before the run`,
        `${getTime(1)} \u001B[32m○\u001B[39m Compiling /main ...`,
        'output of repair',
        `${getTime(7.5)}  GET /main 200`,
        `[devStand] ${getTime(8.5)} starting the server (attempt 1): node server.js`,
        `${getTime(8.6)} between tests runs`,
        `${getTime(10.5)} in the next tests run`,
        '',
      ].join('\n'),
    );

    const projectScript = `import {getDevStandLog} from 'e2ed/utils/ai/devStand';

const [, aiRunId, otherRunId] = process.argv;

console.log(JSON.stringify([getDevStandLog(aiRunId), getDevStandLog(otherRunId)]));
`;
    const otherRun = JSON.parse(run('start')) as Readonly<{aiRunId: string}>;

    // another process is writing the last event right now
    appendFileSync(join(runDirectory, 'events.jsonl'), '{"event":"testsRunSta');

    const {stdout} = runNode(projectDirectory, [
      ...['--input-type=module', '--eval', projectScript],
      ...['--', aiRunId, otherRun.aiRunId],
    ]);

    await expect(
      JSON.parse(stdout),
      'getDevStandLog gives lines of the server since the start of the run, and nothing without the dev stand',
    ).eql([
      [
        {isInTestsRun: false, serverStart: 1, text: '○ Compiling /main ...', time: getTime(1)},
        {isInTestsRun: true, serverStart: 1, text: ' GET /main 200', time: getTime(7.5)},
        {isInTestsRun: false, serverStart: 2, text: 'between tests runs', time: getTime(8.6)},
        {isInTestsRun: true, serverStart: 2, text: 'in the next tests run', time: getTime(10.5)},
      ],
      [],
    ]);
  } finally {
    removeAiProject(projectDirectory);
  }
};

/* eslint-enable @typescript-eslint/no-magic-numbers */

// eslint-disable-next-line max-lines-per-function, max-statements
test('e2ed-ai command works correctly', {meta: {testId: '51'}, testTimeout: 90_000}, async () => {
  const projectDirectory = createAiProject();
  const specDirectory = join(projectDirectory, 'autotests/specs/feature');

  try {
    const help = runAi(specDirectory, 'help');

    await expect(
      help.exitCode === 0 &&
        ['browser', 'doc', 'help', 'script', 'start', 'state', 'test'].every((name) =>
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

    const apiDoc = runAi(specDirectory, 'doc', 'api');

    await expect(
      apiDoc.exitCode === 0 && apiDoc.stdout.includes('# API of e2ed'),
      'doc api prints the document of API',
    ).ok();

    const missingExports = [...Object.keys(e2edRoot), ...Object.keys(e2edActions)].filter(
      (name) => !new RegExp(`^ *- \`(?:abstract )?(?:class )?${name}\\b`, 'm').test(apiDoc.stdout),
    );

    await expect(missingExports, 'every export of e2ed and e2ed/actions is in doc api').eql([]);

    const apiLines = apiDoc.stdout.split('\n');
    const entriesWithoutDescription = apiLines.filter((line, index) => {
      const nextLine = apiLines[index + 1]?.trim() ?? '';

      return (
        /^ *- `/.test(line) &&
        !line.includes('constructor(') &&
        (nextLine === '' || /^(?:- |`type |Example:)/.test(nextLine))
      );
    });

    await expect(entriesWithoutDescription, 'every entry of doc api has a description').eql([]);

    await expect(apiDoc.stdout, 'doc api has examples from JSDoc').contains(
      'const cartPage = await navigateToPage(CartPage, {language});',
    );

    await expect(
      runAi(specDirectory, 'doc', 'unknown').stderr,
      'doc with unknown name is an error with available documents',
    ).contains(
      'available documents: api, code-rules, dev-stand, e2ed-ai, explore, implementer, inventory, locators, playwright-cli, reviewer, test-runs',
    );

    const documentsList = runAi(specDirectory, 'doc').stdout.trim().split('\n').slice(1);

    await expect(
      documentsList.length > 0 && documentsList.every((line) => /^- [a-z\d-]+: \S/.test(line)),
      'doc without name prints the list of documents with titles',
    ).ok();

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

    const outsideRun = JSON.parse(runAi(specDirectory, 'start').stdout) as Readonly<{
      aiRunId: string;
      runDirectory: string;
      state: Readonly<Record<string, unknown>>;
    }>;

    await expect(
      [
        outsideRun.state['status'],
        'specPath' in outsideRun.state,
        existsSync(join(outsideRun.runDirectory, 'state.json')),
        existsSync(join(projectDirectory, 'autotests/ai/e2ed-ai.local.md')),
      ],
      'start without spec creates run outside the pipeline, without spec and local additions',
    ).eql(['running', false, true, false]);

    await expect(
      runAi(specDirectory, 'start', '--new').stderr,
      'start without spec does not take --new',
    ).contains('Usage: e2ed-ai start');

    const start = JSON.parse(runAi(specDirectory, 'start', 'main.feature').stdout) as Readonly<{
      aiRunId: string;
      isFirstRunInProject: boolean;
      isResumed: boolean;
      journalProcessing: Readonly<{endReason: string; isSucceeded: boolean; outputPath: string}>;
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

    await expect(
      [start.journalProcessing, existsSync(join(start.runDirectory, 'journalProcessing.lock'))],
      'start waits until the project script has processed the journal',
    ).eql([
      {
        endReason: 'exit code 0',
        isSucceeded: true,
        outputPath: join(start.runDirectory, 'journalProcessing.log'),
      },
      false,
    ]);

    await expect(
      [
        readJournal(outsideRun.runDirectory).map(({event}) => event),
        existsSync(join(outsideRun.runDirectory, 'journalProcessing.lock')),
        existsSync(join(outsideRun.runDirectory, 'journalProcessing.json')),
      ],
      'journal of the run outside the pipeline is not processed by the project script',
    ).eql([['runStarted'], false, false]);

    const {aiRunId} = start;
    const resumed = JSON.parse(
      runAi(specDirectory, 'start', 'main.feature').stdout,
    ) as typeof start;

    await expect(
      [resumed.aiRunId, resumed.isFirstRunInProject, resumed.isResumed],
      'start continues the unfinished run, which is still the first one without answers of the developer',
    ).eql([aiRunId, true, true]);

    appendFileSync(
      join(projectDirectory, 'autotests/ai/e2ed-ai.local.md'),
      '\n- There is no local checkout of the backend.\n',
    );

    await expect(
      (JSON.parse(runAi(specDirectory, 'start', 'main.feature').stdout) as typeof start)
        .isFirstRunInProject,
      'run is not the first one in the project, if there are answers of the developer',
    ).eql(false);

    await expect(
      runAi(specDirectory, 'state', aiRunId, 'set', 'phase', 'F1').stdout,
      'state prints one line about the change',
    ).eql('State is changed: set "phase"\n');

    runAi(specDirectory, 'state', aiRunId, 'append', 'answers', '{"answer":"yes"}');
    runAi(specDirectory, 'state', aiRunId, 'set', 'note', 'text');
    runAi(specDirectory, 'state', aiRunId, 'delete', 'note');

    const valuePath = join(specDirectory, 'value.json');

    writeFileSync(valuePath, '\uFEFF{"question":"It\'s \\"ok\\"?"}\n');
    runAi(specDirectory, 'state', aiRunId, 'append', 'questions', '--file', 'value.json');

    const state = JSON.parse(runAi(specDirectory, 'state', aiRunId).stdout) as Readonly<
      Record<string, unknown>
    >;

    await expect(
      [state['phase'], state['answers'], 'note' in state, state['questions']],
      'state sets, appends and deletes fields, and reads value from file',
    ).eql(['F1', [{answer: 'yes'}], false, [{question: 'It\'s "ok"?'}]]);

    await expect(
      [
        runAi(specDirectory, 'state', aiRunId, 'set', 'specPath', 'x').stderr,
        runAi(specDirectory, 'state', aiRunId, 'set', 'status', 'done').stderr,
        runAi(specDirectory, 'state', aiRunId, 'set', 'note', '--file').stderr,
      ].join('\n'),
      'state does not change managed fields and invalid status, and requires the path to file',
    ).match(/managed by e2ed-ai[\s\S]*Invalid status "done"[\s\S]*requires the path/);

    const scriptsDirectory = join(projectDirectory, 'autotests/scripts');

    writeFileSync(join(scriptsDirectory, 'print.mjs'), scriptCode);

    const scriptArgs = ['--indexes', '0, 1', 'with "quotes"', '--env', 'A=1'];
    const scriptRun = runAi(
      specDirectory,
      ...['script', aiRunId, '--env', 'E2ED_AI_FIRST=1', '--env', 'E2ED_AI_SECOND=a=b c'],
      ...['print', ...scriptArgs],
    );
    const scriptOutput = JSON.stringify([scriptArgs, '1', 'a=b c', realpathSync(projectDirectory)]);

    await expect(
      [
        scriptRun.exitCode,
        scriptRun.stdout,
        scriptRun.stderr,
        readFileSync(join(start.runDirectory, 'scripts/01-print.log'), 'utf8'),
      ],
      'script runs the project script with variables and arguments, and saves its output',
    ).eql([scriptExitCode, scriptOutput, 'warning', `${scriptOutput}warning`]);

    await expect(
      [
        runAi(specDirectory, 'script', aiRunId, 'absent').stderr,
        runAi(specDirectory, 'script', aiRunId, '--env', 'A', 'print').stderr,
        runAi(specDirectory, 'script', aiRunId, '--env', 'A=1').stderr,
        runAi(specDirectory, 'test', aiRunId, 'main.ts', '--env', '=1').stderr,
      ].join('\n'),
      'script requires a name of existing script, and --env requires name and value',
    ).match(
      /no project script "absent"[\s\S]*: print, processJournal\n[\s\S]*but got "A"[\s\S]*Usage: e2ed-ai script[\s\S]*but got "=1"/,
    );

    const finish = runAi(specDirectory, 'state', aiRunId, 'set', 'status', 'finished');
    const processingResult = JSON.parse(
      readFileSync(join(start.runDirectory, 'journalProcessing.json'), 'utf8'),
    ) as Readonly<{startedAt: string}>;

    await expect(
      [
        finish.exitCode,
        finish.stdout.split('\n')[1],
        existsSync(join(start.runDirectory, 'journalProcessing.lock')),
        processingResult.startedAt > String(readJournal(start.runDirectory).at(-1)?.['time']),
      ],
      'the end of the run waits until the project script has processed the whole journal',
    ).eql([0, 'The journal of the run is processed by processJournal.mjs', false, true]);

    await expect(
      runAi(specDirectory, 'state', outsideRun.aiRunId, 'set', 'status', 'finished').stdout,
      'the end of the run outside the pipeline does not process the journal',
    ).eql('State is changed: set "status"\n');

    await expect(
      readJournal(start.runDirectory)
        .filter(({event}) => event !== 'dataNotCollected')
        .slice(0, firstEventsCount)
        .map(({command, event, field, phase, value}) => [event, command ?? field, phase, value]),
      'journal has events of the start of the run, of commands and of changes of the state',
    ).eql([
      ['runStarted', undefined, undefined, undefined],
      ['runContinued', undefined, undefined, undefined],
      ['runContinued', undefined, undefined, undefined],
      ['commandStarted', 'state', undefined, undefined],
      ['stateChanged', 'phase', 'F1', 'F1'],
      ['commandEnded', 'state', 'F1', undefined],
      ['commandStarted', 'state', 'F1', undefined],
    ]);

    const journal = readJournal(start.runDirectory);
    const failedScript = journal.find(({error}) => String(error).includes('"absent"'));

    await expect(
      [
        journal.find(({field}) => field === 'questions')?.['value'],
        journal.find(
          ({args, event}) => event === 'commandEnded' && String(args).includes('print'),
        )?.['exitCode'],
        failedScript?.['exitCode'],
        journal.every(({time}) => typeof time === 'string'),
      ],
      'journal has values from files, exit codes and errors of commands',
    ).eql([{question: 'It\'s "ok"?'}, scriptExitCode, 1, true]);

    await expect(
      [
        [
          ...new Set(
            journal.flatMap(({data, event}) => (event === 'dataNotCollected' ? data : [])),
          ),
        ],
        readdirSync(join(start.runDirectory, 'starts/03')).sort(),
      ],
      'data that cannot be collected (without git repository and agent session, a document with a wrong include) is written to the journal',
    ).eql([
      [
        'starts/01: state of git',
        'starts/01/documents/reviewer.md',
        'transcripts',
        'starts/02: state of git',
        'starts/02/documents/reviewer.md',
        'starts/03: state of git',
        'starts/03/documents/reviewer.md',
        'commit of the start for patches (HEAD is used)',
        'result.patch',
        'patches',
      ],
      ['documents', 'environment.json', 'spec.feature'],
    ]);

    const runsPath = join(projectDirectory, 'journal-runs.txt');
    const processJournalRuns = readFileSync(runsPath, 'utf8').trim().split('\n');

    await expect(
      [
        processJournalRuns.every((id) => id === aiRunId),
        processJournalRuns.length < readJournal(start.runDirectory).length,
        existsSync(join(start.runDirectory, 'journalProcessing.lock')),
      ],
      'journal is processed by the project script in the background, one run for several events',
    ).eql([true, true, false]);

    writeFileSync(join(projectDirectory, 'fail-journal'), '');

    const beforeFailure = runAi(specDirectory, 'state', aiRunId);

    await waitForJournalProcessing(start.runDirectory);

    const afterFailure = runAi(specDirectory, 'state', aiRunId);

    await waitForJournalProcessing(start.runDirectory);
    unlinkSync(join(projectDirectory, 'fail-journal'));
    runAi(specDirectory, 'state', aiRunId);
    await waitForJournalProcessing(start.runDirectory);

    await expect(
      [
        beforeFailure.stderr,
        afterFailure.exitCode,
        afterFailure.stdout === beforeFailure.stdout,
        runAi(specDirectory, 'state', aiRunId).stderr,
        readFileSync(join(start.runDirectory, 'journalProcessing.log'), 'utf8'),
        readJournal(start.runDirectory)
          .map(({event}) => event)
          .filter((event) => String(event).startsWith('journalProcessing')),
      ],
      'failure of the project script does not affect commands and is written to the journal once',
    ).eql(['', 0, true, '', '', ['journalProcessingFailed', 'journalProcessingRecovered']]);

    await expect(afterFailure.stderr, 'commands print the failure of the project script').match(
      /^\[journal\] The script processJournal\.mjs failed at \S+ \(exit code 3\); its output: /,
    );

    const newRun = JSON.parse(runAi(specDirectory, 'start', 'main.feature').stdout) as typeof start;

    await expect(
      newRun.aiRunId !== aiRunId && !newRun.isResumed,
      'start creates new run, if previous run is finished',
    ).ok();

    writeFileSync(join(projectDirectory, 'fail-journal'), '');

    const failedStart = JSON.parse(
      runAi(specDirectory, 'start', 'main.feature').stdout,
    ) as typeof start;
    const failedStop = runAi(specDirectory, 'state', newRun.aiRunId, 'set', 'status', 'stopped');

    unlinkSync(join(projectDirectory, 'fail-journal'));

    const stop = runAi(specDirectory, 'state', newRun.aiRunId, 'set', 'status', 'stopped');

    await expect(
      [
        failedStart.aiRunId === newRun.aiRunId,
        failedStart.journalProcessing.isSucceeded,
        failedStart.journalProcessing.endReason,
        failedStop.exitCode,
        /^\[journal\] The status is set, but .* \(exit code 3\); its output: /.test(
          failedStop.stderr,
        ),
        stop.exitCode,
        stop.stderr,
      ],
      'start and the end of the run report the failure of the project script, the repeated command runs it again',
    ).eql([true, false, 'exit code 3', 1, true, 0, '']);

    unlinkSync(join(scriptsDirectory, 'processJournal.mjs'));

    await expect(
      runAi(specDirectory, 'start', 'main.feature').stderr,
      'start requires the project script processJournal.mjs',
    ).contains('requires the project script "autotests/scripts/processJournal.mjs"');

    await expect(
      runAi(specDirectory, 'test', aiRunId, 'main.ts').stderr,
      'test requires the pack ai.ts',
    ).contains('There is no pack "autotests/packs/ai.ts"');

    const stopFlagErrors = [
      ['--explore', 'main.ts', '--stop-before-step'],
      ['--explore', '--stop-before-step', '"\\ ', 'main.ts'],
      ['--stop-before-step', 'Step', 'main.ts'],
      ['--explore', '--stop-before-step', 'Step'],
    ].map((args) => runAi(specDirectory, 'test', aiRunId, ...args).stderr);

    await expect(
      stopFlagErrors.join('\n'),
      'test requires a step name, explore mode and test files for --stop-before-step',
    ).match(
      /requires the name[\s\S]*requires the name[\s\S]*only together with "--explore"[\s\S]*Usage: e2ed-ai test/,
    );

    const tmpDirectory = join(projectDirectory, 'autotests/reports/tmp');

    // the directory of another working run of e2ed, so `e2ed-ai test` waits and does not start e2ed
    mkdirSync(tmpDirectory);
    mkdirSync(join(projectDirectory, 'autotests/packs'));
    writeFileSync(join(projectDirectory, 'autotests/packs/ai.ts'), '');

    const waitingTest = runNode(
      projectDirectory,
      ['-e', "require('e2ed/bin/ai')", '--', 'test', aiRunId, 'autotests/packs/ai.ts'],
      {timeoutInMs: waitingTimeoutInMs},
    );

    await expect(
      [
        waitingTest.stdout,
        existsSync(tmpDirectory),
        existsSync(join(start.runDirectory, 'tests-01')),
      ],
      'test waits for the end of another run of e2ed in the project',
    ).eql([
      'Another run of e2ed works in this project (the directory "autotests/reports/tmp" exists): waiting for its end\n',
      true,
      false,
    ]);

    runNode(projectDirectory, [
      ...['-e', closedSessionCode, '--'],
      ...['test', aiRunId, 'autotests/packs/ai.ts'],
    ]);

    const browserVersion = runAi(specDirectory, 'browser', aiRunId, '--version');

    await expect(
      browserVersion.exitCode === 0 &&
        browserVersion.stdout.includes(start.state.playwrightVersion),
      'browser runs playwright-cli from Playwright of e2ed',
    ).ok();

    const stateLockPath = join(outsideRun.runDirectory, 'state.json.lock');
    const longAgo = new Date(0);

    // the lock of a killed process
    writeFileSync(stateLockPath, '');
    utimesSync(stateLockPath, longAgo, longAgo);
    runNode(projectDirectory, ['-e', stateChangesCode, '--', outsideRun.aiRunId]);

    const {changes} = JSON.parse(
      runAi(specDirectory, 'state', outsideRun.aiRunId).stdout,
    ) as Readonly<{changes: readonly number[]}>;

    await expect(
      [[...changes].sort((a, b) => a - b), existsSync(stateLockPath)],
      'simultaneous changes of the state are not lost',
    ).eql([[...Array(stateChangesCount).keys()], false]);

    const reportPath = join(projectDirectory, 'report.html');

    writeFileSync(
      reportPath,
      createHtmlReport([
        createTestRun({logEvents: logEventsWithResponses, name: 'first', status: 'passed'}),
        createTestRun({
          logEvents: [responseOfSecondTest],
          name: 'second',
          runError:
            "E2edError {\n  message: 'Caught an error in step \"Open page\"',\n  params: {\n    cause: 'TimeoutError: page.goto: Timeout 5000ms exceeded.\\n' +\n      'Call log:\\n'\n  }\n}",
          status: 'failed',
        }),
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

    const testRuns = fullTestRuns as readonly FullTestRun[];
    const timelineHeader =
      'time (UTC)\tstatus\tduration\tsource\ttest run\tattempt\tmethod and URL\tbody';
    const timelineLines = [
      '10:00:00.050\t201\t2ms\ttest\tautotests/tests/second.ts (retry 1)\t\tPOST https://api.test/users\t',
      `10:00:00.100\t200\t5ms\ttest\tautotests/tests/first.ts (retry 1)\t1/5\tGET https://api.test/users/${entityId}\t{"id":"${entityId}"}`,
      '10:00:00.200\t404\t7ms\tpage\tautotests/tests/first.ts (retry 1)\t\thttps://app.test/missing\t',
      '10:00:00.300\t500\t9ms\tpage\tautotests/tests/first.ts (retry 1)\t\thttps://api.test/fail\t{"error":"boom"}',
    ] as const;

    await expect(
      getResponsesTimeline(testRuns),
      'getResponsesTimeline prints responses of the test and of the page by time, without duplicates',
    ).eql([timelineHeader, ...timelineLines].join('\n'));

    await expect(
      [
        getResponsesTimeline(testRuns, {status: '5xx'}),
        getResponsesTimeline(testRuns, {source: 'page', status: '!500'}),
        getResponsesTimeline(testRuns, {filePath: 'second', url: 'api.test/users'}),
        getResponsesTimeline(testRuns, {status: '302'}),
      ],
      'getResponsesTimeline filters responses by status, source, file path and URL',
    ).eql([
      [timelineHeader, timelineLines[3]].join('\n'),
      [timelineHeader, timelineLines[2]].join('\n'),
      [timelineHeader, timelineLines[0]].join('\n'),
      'No HTTP responses',
    ]);

    await expect(
      getResponsesTimeline(testRuns, {bodyLength: 9, isSummary: true, source: 'test'}),
      'getResponsesTimeline prints summary with ids replaced and trimmed bodies',
    ).eql(
      [
        'count\ttime (UTC)\tstatus\tsource\tmethod and URL\tbody',
        '1\t10:00:00.050–10:00:00.050\t201\ttest\tPOST https://api.test/users\t',
        '1\t10:00:00.100–10:00:00.100\t200\ttest\tGET https://api.test/users/<id>\t{"id":"<i…',
      ].join('\n'),
    );

    await expect(
      readFileSync(join(start.runDirectory, 'state.json'), 'utf8'),
      'state is saved to state.json',
    ).contains('"status": "finished"');

    await assertGitData();
    await assertTranscripts();
    await assertMetrics();

    await expect(
      readJournal(start.runDirectory).some(({error: text}) =>
        /^the parent process \d+ \(the agent session\) is gone$/.test(String(text)),
      ),
      'test does not wait for another run of e2ed, when the session of the agent is closed',
    ).ok();
  } finally {
    removeAiProject(projectDirectory);
  }
});
