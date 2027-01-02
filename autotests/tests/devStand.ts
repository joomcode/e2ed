/* eslint-disable max-lines */

import {copyFileSync, existsSync, readFileSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {join} from 'node:path';

import {test} from 'autotests';
import {
  createAiRun,
  createDevStandProject,
  getFreePort,
  readDevStandLog,
  readJournal,
  removeAiProject,
  runAi,
  startDevStand,
} from 'autotests/utils';
import {expect} from 'e2ed';

const okStatus = 200;
const hangTimeoutInMs = 1_500;
const leftOverStopTimeoutInMs = 15_000;
const parentCheckTimeoutInMs = 7_000;
const repairDelayInMs = 1_500;
const scriptEventsCount = 5;
const stopLineTimeoutInMs = 1_000;
const stopTimeoutInMs = 500;

/**
 * Parent process of the dev stand: starts it with the same output and waits.
 */
const parentCode =
  "require('node:child_process').spawn(process.execPath, ['stand.mjs'], {stdio: 'inherit'}); setInterval(() => {}, 1000);";

/**
 * Returns `answered`, if the server on the local port answers.
 */
const getAnswer = (port: number): Promise<string> =>
  fetch(`http://localhost:${port}/`).then(
    () => 'answered',
    () => 'not answered',
  );

// eslint-disable-next-line max-lines-per-function, max-statements
test('runDevStand works correctly', {meta: {testId: '203'}, testTimeout: 60_000}, async () => {
  const {aiRunId, projectDirectory} = createDevStandProject();
  const port = await getFreePort();
  const url = `http://localhost:${port}/`;
  const logPath = `autotests/reports/ai/${aiRunId}/devStand.log`;
  const stands: ReturnType<typeof startDevStand>[] = [];

  const start = (
    options: Partial<Parameters<typeof startDevStand>[1]> = {},
    args?: readonly string[],
  ): ReturnType<typeof startDevStand> => {
    const stand = startDevStand(projectDirectory, {aiRunId, mode: 'ok', port, ...options}, args);

    stands.push(stand);

    return stand;
  };

  const run = async (
    mode: Parameters<typeof startDevStand>[1]['mode'],
  ): Promise<readonly [number | null, string]> => {
    const stand = start({checkTimeoutInMs: hangTimeoutInMs, mode});
    const exitCode = await stand.exitCode;

    return [exitCode, stand.getOutput()];
  };

  try {
    const stand = start();
    const isReady = await stand.waitForOutput('[devStand] ready: ');

    await expect(isReady, 'dev stand is ready').ok();

    await expect(stand.getOutput(), 'starting line names URL and log').contains(
      `[devStand] starting: http://localhost:${port} (test stand); log: ${logPath}`,
    );

    const info = JSON.parse(
      readFileSync(
        join(projectDirectory, 'autotests/reports/ai', aiRunId, 'devStand.json'),
        'utf8',
      ),
    ) as Readonly<{pid: number; ports: readonly number[]; serverPid: number}>;

    await expect(
      [info.pid === stand.child.pid, info.ports, typeof info.serverPid],
      'devStand.json has pids and ports',
    ).eql([true, [port], 'number']);

    const response = await fetch(url);

    await expect(response.status, 'server answers').eql(okStatus);

    await expect(
      readDevStandLog(projectDirectory, aiRunId),
      'log has server output with time',
    ).match(/\n\d{4}-\d{2}-\d{2}T[\d:.]+Z listening on \d+\n/);

    const second = start();
    const secondExitCode = await second.exitCode;

    await expect(
      [secondExitCode, second.getOutput().trim()],
      'second dev stand of the same run reports the running one',
    ).eql([0, `[devStand] already running: http://localhost:${port} (pid ${info.pid})`]);

    const secondRunId = createAiRun(projectDirectory);
    const shared = start({aiRunId: secondRunId});
    const sharedExitCode = await shared.exitCode;

    await expect(
      [sharedExitCode, shared.getOutput().trim()],
      'the same dev stand of another running run is used',
    ).eql([
      0,
      `[devStand] already running: http://localhost:${port} (test stand), the dev stand of run ${aiRunId} (status running, pid ${info.pid}); log: ${logPath}`,
    ]);

    await expect(
      readFileSync(
        join(projectDirectory, 'autotests/reports/ai', secondRunId, 'devStand.json'),
        'utf8',
      ),
      'devStand.json of the second run describes the used dev stand',
    ).contains(`"aiRunId": "${aiRunId}"`);

    const busy = start({aiRunId: secondRunId, description: 'other stand'});
    const busyExitCode = await busy.exitCode;

    await expect(
      [busyExitCode, busy.getOutput().trim()],
      'port busy by the dev stand of running run with another description',
    ).eql([
      1,
      `[devStand] port ${port} is busy: the dev stand of run ${aiRunId} (status running, pid ${info.pid}), http://localhost:${port} (test stand); this run needs http://localhost:${port} (other stand)`,
    ]);

    runAi(
      join(projectDirectory, 'autotests/specs/feature'),
      'state',
      aiRunId,
      'set',
      'status',
      'finished',
    );

    const leftOverStopper = start({aiRunId: secondRunId});
    const isStopperReady = await leftOverStopper.waitForOutput(
      '[devStand] ready: ',
      leftOverStopTimeoutInMs,
    );

    await expect(isStopperReady, 'dev stand is ready after the stop of the left over one').ok();

    await expect(leftOverStopper.getOutput(), 'left over dev stand is stopped').contains(
      `[devStand] stopping the left over dev stand of run ${aiRunId} (status finished, pid ${info.pid})`,
    );

    const leftOverExitCode = await stand.exitCode;

    await expect(
      [leftOverExitCode, stand.getOutput().includes('[devStand] stopping: got SIGTERM')],
      'left over dev stand stops by signal with code 0',
    ).eql([0, true]);

    leftOverStopper.child.kill('SIGTERM');

    const stopperExitCode = await leftOverStopper.exitCode;
    const answerAfterStop = await getAnswer(port);

    await expect([stopperExitCode, answerAfterStop], 'dev stand stops its server by signal').eql([
      0,
      'not answered',
    ]);

    const stoppedInfo = JSON.parse(
      readFileSync(
        join(projectDirectory, 'autotests/reports/ai', secondRunId, 'devStand.json'),
        'utf8',
      ),
    ) as Readonly<Record<string, unknown>>;

    await expect(
      ['pid' in stoppedInfo, 'serverPid' in stoppedInfo, stoppedInfo['url']],
      'devStand.json of the stopped dev stand has no pids',
    ).eql([false, false, `http://localhost:${port}`]);

    const otherServer = createServer().listen(port);
    const blocked = start();
    const blockedExitCode = await blocked.exitCode;

    await new Promise((resolve) => {
      otherServer.close(resolve);
    });

    await expect([blockedExitCode, blocked.getOutput().trim()], 'port busy by another program').eql(
      [1, `[devStand] port ${port} is busy: not a dev stand of this working copy`],
    );

    const [crashExitCode, crashOutput] = await run('crash');

    await expect(
      [
        crashExitCode,
        crashOutput.includes('[devStand] attempt 1 failed: the server exited with code 3'),
        crashOutput.includes(
          `[devStand] not ready: the server exited with code 3; see the log ${logPath}`,
        ),
      ],
      'crash of the server before readiness',
    ).eql([1, true, true]);

    const [errorExitCode, errorOutput] = await run('error500');

    await expect(
      [
        errorExitCode,
        errorOutput.includes(`[devStand] not ready: ${url} answered with status 500`),
      ],
      'server error status fails readiness at once',
    ).eql([1, true]);

    const [hangExitCode, hangOutput] = await run('hang');

    await expect(
      [hangExitCode, hangOutput.includes(`[devStand] not ready: ${url} is not ready in 1.5s (`)],
      'hanging server fails readiness by timeout',
    ).eql([1, true]);

    const [crashAfterReadyExitCode, crashAfterReadyOutput] = await run('crashAfterReady');

    await expect(
      [
        crashAfterReadyExitCode,
        crashAfterReadyOutput.includes('[devStand] ready: '),
        crashAfterReadyOutput.includes(
          '[devStand] exited unexpectedly: the server exited with code 4',
        ),
      ],
      'crash of the ready server',
    ).eql([1, true, true]);

    const repaired = start({mode: 'needsRepair', withRepair: true});
    const isRepairedReady = await repaired.waitForOutput('[devStand] ready: ');

    await expect(isRepairedReady, 'repaired dev stand is ready').ok();

    await expect(
      ['attempt 1 failed: the server exited with code 3', 'repair: '].every((line) =>
        repaired.getOutput().includes(`[devStand] ${line}`),
      ),
      'dev stand reports the failed attempt and the repair',
    ).ok();

    repaired.child.kill('SIGTERM');

    const repairedExitCode = await repaired.exitCode;

    await expect(repairedExitCode, 'repaired dev stand stops').eql(0);

    rmSync(join(projectDirectory, 'repaired'));

    const repairing = start({mode: 'needsRepair', repairDelayInMs, withRepair: true});
    const isRepairStarted = await repairing.waitForOutput('[devStand] repair: ');

    await expect(isRepairStarted, 'repair is started').ok();

    repairing.child.kill('SIGTERM');

    const isWaiting = await repairing.waitForOutput(
      '[devStand] stopping: got SIGTERM; waiting for the repair to finish',
      stopLineTimeoutInMs,
    );

    await expect(isWaiting, 'stop waits for the repair').ok();

    const repairingExitCode = await repairing.exitCode;

    await expect(
      [repairingExitCode, existsSync(join(projectDirectory, 'repaired'))],
      'repair is finished before the exit',
    ).eql([0, true]);

    await expect(
      readDevStandLog(projectDirectory, aiRunId).split(
        'stopping: got SIGTERM; waiting for the repair to finish',
      )[1],
      'server is not started after the stop',
    ).notContains('starting the server');

    const parent = start({}, ['-e', parentCode]);
    const isParentStandReady = await parent.waitForOutput('[devStand] ready: ');

    await expect(isParentStandReady, 'dev stand of the parent is ready').ok();

    parent.child.kill('SIGKILL');

    const isStopping = await parent.waitForOutput(
      `[devStand] stopping: the parent process ${parent.child.pid} is gone`,
      parentCheckTimeoutInMs,
    );

    await expect(isStopping, 'dev stand stops after the parent').ok();

    await new Promise((resolve) => {
      setTimeout(resolve, stopTimeoutInMs);
    });

    const answerAfterParent = await getAnswer(port);

    await expect(answerAfterParent, 'server is stopped after the parent').eql('not answered');

    const scriptsDirectory = join(projectDirectory, 'autotests/scripts');

    copyFileSync(join(projectDirectory, 'stand.mjs'), join(scriptsDirectory, 'stand.mjs'));

    const scriptStand = start({}, [
      ...[
        '-e',
        "require('e2ed/bin/ai')",
        '--',
        'script',
        aiRunId,
        '--env',
        'DESCRIPTION=by script',
      ],
      'stand',
    ]);
    const isScriptStandReady = await scriptStand.waitForOutput(
      `[devStand] ready: http://localhost:${port} (by script)`,
    );

    await expect(isScriptStandReady, 'dev stand started by e2ed-ai script is ready').ok();

    const {pid: standPid} = JSON.parse(
      readFileSync(
        join(projectDirectory, 'autotests/reports/ai', aiRunId, 'devStand.json'),
        'utf8',
      ),
    ) as Readonly<{pid: number}>;

    // both the script and the command get the signal, as from a terminal, so the script gets it twice
    process.kill(standPid, 'SIGTERM');
    scriptStand.child.kill('SIGTERM');

    const scriptStandExitCode = await scriptStand.exitCode;
    const answerAfterScript = await getAnswer(port);

    await expect(
      [scriptStandExitCode, answerAfterScript],
      'dev stand started by e2ed-ai script stops its server by repeated signals',
    ).eql([0, 'not answered']);

    await expect(
      readJournal(join(projectDirectory, 'autotests/reports/ai', aiRunId))
        .slice(-scriptEventsCount)
        .map(({event, exitCode, text}) => [event, text ?? exitCode]),
      'journal has lines of the dev stand and the command that started it',
    ).eql([
      ['commandStarted', undefined],
      ['devStandLine', `starting: http://localhost:${port} (by script); log: ${logPath}`],
      ['devStandLine', `ready: http://localhost:${port} (by script)`],
      ['devStandLine', 'stopping: got SIGTERM'],
      ['commandEnded', 0],
    ]);
  } finally {
    for (const stand of stands) {
      stand.child.kill('SIGKILL');
    }

    removeAiProject(projectDirectory);
  }
});
