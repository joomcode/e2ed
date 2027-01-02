import {join} from 'node:path';

import {getAiRunDirectory} from '../getAiRunDirectory';
import {getProjectDirectory} from '../getProjectDirectory';
import {getProjectRelativePath} from '../getProjectRelativePath';

import {checkPorts} from './checkPorts';
import {DEV_STAND_LOG_FILE_NAME} from './constants';
import {removeDevStandPids, writeDevStandInfo} from './devStandInfo';
import {getDevStandAddress} from './getDevStandAddress';
import {printLine} from './printLine';
import {startUntilReady} from './startUntilReady';
import {stopProcess} from './stopProcess';
import {watchLifecycle} from './watchLifecycle';
import {writeLineToLog} from './writeToLog';

import type {DevStandInfo, DevStandOptions, DevStandState} from '../../../types/internal';

/**
 * Waits for the exit of the ready server; returns the exit code, or `undefined` when the dev stand is stopping.
 */
const waitForServerExit = async (state: DevStandState): Promise<number | undefined> => {
  const {server} = state;

  if (server === undefined) {
    return 1;
  }

  const {child, getExitReason} = server;

  if (getExitReason() === undefined) {
    await new Promise((resolve) => {
      child.once('exit', resolve);
    });
  }

  if (state.stopReason !== undefined) {
    return undefined;
  }

  printLine(
    state,
    `exited unexpectedly: ${getExitReason()}; see the log ${state.relativeLogPath}`,
    true,
  );

  return 1;
};

/**
 * Runs the dev stand until it is ready, then waits for the exit of its server;
 * returns the exit code, or `undefined` when the dev stand is stopping (`stop` finishes it).
 */
const run = async (state: DevStandState): Promise<number | undefined> => {
  const portsExitCode = await checkPorts(state);

  if (portsExitCode !== undefined || state.stopReason !== undefined) {
    return portsExitCode;
  }

  const {description, ports, url} = state.options;
  const address = getDevStandAddress(state.options);
  const info: DevStandInfo = {
    aiRunId: state.aiRunId,
    description,
    logPath: state.relativeLogPath,
    pid: process.pid,
    ports,
    startedAt: new Date().toISOString(),
    url,
  };

  writeDevStandInfo(state.runDirectory, info);
  printLine(state, `starting: ${address}; log: ${state.relativeLogPath}`);

  const notReadyReason = await startUntilReady(state, info);

  if (state.stopReason !== undefined) {
    return undefined;
  }

  if (notReadyReason !== undefined) {
    printLine(state, `not ready: ${notReadyReason}; see the log ${state.relativeLogPath}`, true);

    return 1;
  }

  printLine(state, `ready: ${address}`);
  writeLineToLog(state.logPath, `ready: ${address}`);

  return waitForServerExit(state);
};

/**
 * Runs the dev stand of AI pipeline run: starts the server (with output to `devStand.log` in the directory
 * of the run), waits for its readiness and works until it is stopped (by signal, or when the parent process
 * is gone) or until the server exits. Prints fixed lines `[devStand] …` (see the document `dev-stand`);
 * resolves with exit code (0 after stop, 1 on failure).
 */
export const runDevStand = (options: DevStandOptions): Promise<number> => {
  const projectDirectory = getProjectDirectory(options.cwd);
  const runDirectory = getAiRunDirectory(projectDirectory, options.aiRunId);
  const logPath = join(runDirectory, DEV_STAND_LOG_FILE_NAME);

  return new Promise((resolve) => {
    let removeWatchers = (): void => {};

    const state: DevStandState = {
      aiRunId: options.aiRunId,
      exitCode: undefined,
      finish: (exitCode) => {
        if (state.exitCode === undefined) {
          state.exitCode = exitCode;
          removeDevStandPids(runDirectory);
          removeWatchers();
          resolve(exitCode);
        }
      },
      logPath,
      options,
      projectDirectory,
      relativeLogPath: getProjectRelativePath(projectDirectory, logPath),
      repairCommand: undefined,
      runDirectory,
      server: undefined,
      stopReason: undefined,
    };

    removeWatchers = watchLifecycle(state);

    run(state).then(
      (exitCode) => {
        if (exitCode !== undefined) {
          state.finish(exitCode);
        }
      },
      (error: unknown) => {
        printLine(
          state,
          `not ready: ${error instanceof Error ? error.message : String(error)}`,
          true,
        );

        const stopPromise =
          state.server === undefined ? Promise.resolve() : stopProcess(state.server.child);

        void stopPromise.finally(() => state.finish(1));
      },
    );
  });
};
