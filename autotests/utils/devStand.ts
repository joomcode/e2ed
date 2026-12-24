/* eslint-disable max-lines */

import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {join} from 'node:path';

import {createAiProject, runAi} from './ai';

type DevStandProcess = Readonly<{
  child: ReturnType<typeof spawn>;
  exitCode: Promise<number | null>;
  getOutput: () => string;
  waitForOutput: (text: string, timeoutInMs?: number) => Promise<boolean>;
}>;

type DevStandProject = Readonly<{aiRunId: string; projectDirectory: string}>;

/**
 * Options of test dev stand: run, port, behavior of the server (`mode`) and of the dev stand.
 */
type DevStandTestOptions = Readonly<{
  aiRunId: string;
  checkTimeoutInMs?: number;
  description?: string;
  mode: 'crash' | 'crashAfterReady' | 'error500' | 'hang' | 'needsRepair' | 'ok';
  port: number;
  repairDelayInMs?: number;
  withRepair?: boolean;
}>;

const outputCheckIntervalInMs = 50;

/**
 * Server of test dev stand: its behavior is set by `MODE` (`ok`, `crash`, `crashAfterReady`,
 * `error500`, `hang`, `needsRepair`).
 */
const serverCode = `const {existsSync} = require('node:fs');
const {createServer} = require('node:http');

const mode = process.env.MODE;

if (mode === 'crash' || (mode === 'needsRepair' && !existsSync('repaired'))) {
  console.error('server crashed');
  process.exit(3);
}

createServer((request, response) => {
  if (mode === 'hang') {
    return;
  }

  response.statusCode = mode === 'error500' ? 500 : 200;
  response.end('ok');

  if (mode === 'crashAfterReady') {
    setTimeout(() => process.exit(4), 300);
  }
}).listen(Number(process.env.PORT), () => console.log('listening on ' + process.env.PORT));
`;

/**
 * Script of test dev stand (like `runLocalDevStand.mjs` of a project).
 */
const standCode = `import {runDevStand} from 'e2ed/utils/ai/devStand';

const {AI_RUN_ID, CHECK_TIMEOUT, DESCRIPTION, PORT, REPAIR_DELAY, WITH_REPAIR} = process.env;
const url = 'http://localhost:' + PORT;
const repairCode = "setTimeout(() => require('node:fs').writeFileSync('repaired', ''), " + (REPAIR_DELAY ?? 0) + ')';

process.exitCode = await runDevStand({
  aiRunId: AI_RUN_ID,
  args: ['server.js'],
  command: process.execPath,
  cwd: process.cwd(),
  description: DESCRIPTION,
  ports: [Number(PORT)],
  readinessChecks: [{intervalInMs: 100, timeoutInMs: Number(CHECK_TIMEOUT || 3000), url: url + '/'}],
  repair: WITH_REPAIR ? ({runToLog}) => runToLog(process.execPath, ['-e', repairCode]) : undefined,
  url,
});
`;

/**
 * Creates new AI pipeline run in the project; returns its identifier.
 */
export const createAiRun = (projectDirectory: string): string =>
  (
    JSON.parse(
      runAi(join(projectDirectory, 'autotests/specs/feature'), 'start', 'main.feature', '--new')
        .stdout,
    ) as Readonly<{aiRunId: string}>
  ).aiRunId;

/**
 * Creates temporary project with test dev stand (`server.js` and `stand.mjs`) and AI pipeline run.
 */
export const createDevStandProject = (): DevStandProject => {
  const projectDirectory = createAiProject();

  writeFileSync(join(projectDirectory, 'server.js'), serverCode);
  writeFileSync(join(projectDirectory, 'stand.mjs'), standCode);

  return {aiRunId: createAiRun(projectDirectory), projectDirectory};
};

/**
 * Get free local port.
 */
export const getFreePort = (): Promise<number> =>
  new Promise((resolve) => {
    const server = createServer();

    server.listen(0, () => {
      const address = server.address();

      server.close(() =>
        resolve(typeof address === 'object' && address !== null ? address.port : 0),
      );
    });
  });

/**
 * Reads the log of the dev stand of AI pipeline run.
 */
export const readDevStandLog = (projectDirectory: string, aiRunId: string): string =>
  readFileSync(join(projectDirectory, 'autotests/reports/ai', aiRunId, 'devStand.log'), 'utf8');

/**
 * Starts test dev stand (`stand.mjs`, or Node.js with other arguments) with options.
 */
export const startDevStand = (
  projectDirectory: string,
  options: DevStandTestOptions,
  args: readonly string[] = ['stand.mjs'],
): DevStandProcess => {
  const env = Object.fromEntries([
    ['AI_RUN_ID', options.aiRunId],
    ['CHECK_TIMEOUT', String(options.checkTimeoutInMs ?? '')],
    ['DESCRIPTION', options.description ?? 'test stand'],
    ['MODE', options.mode],
    ['PORT', String(options.port)],
    ['REPAIR_DELAY', String(options.repairDelayInMs ?? 0)],
    ['WITH_REPAIR', options.withRepair === true ? 'true' : ''],
  ]) as Readonly<Record<string, string>>;
  const child = spawn(process.execPath, args, {
    cwd: projectDirectory,
    env: {...process.env, ...env},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';

  child.stdout.on('data', (data: Buffer) => {
    output += String(data);
  });
  child.stderr.on('data', (data: Buffer) => {
    output += String(data);
  });

  const exitCode = new Promise<number | null>((resolve) => {
    child.once('exit', resolve);
  });

  const waitForOutput = async (text: string, timeoutInMs = 5_000): Promise<boolean> => {
    const endTimeInMs = Date.now() + timeoutInMs;

    while (!output.includes(text) && Date.now() < endTimeInMs) {
      await new Promise((resolve) => {
        setTimeout(resolve, outputCheckIntervalInMs);
      });
    }

    return output.includes(text);
  };

  return {child, exitCode, getOutput: () => output, waitForOutput};
};
