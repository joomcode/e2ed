import {spawn} from 'node:child_process';

import {SERVER_START_TEXT} from './constants';
import {writeDevStandInfo} from './devStandInfo';
import {pipeToLog} from './pipeToLog';
import {writeLineToLog} from './writeToLog';

import type {DevStandInfo, DevStandServer, DevStandState} from '../../../types/internal';

/**
 * Starts the server of the dev stand (with output to the log) and saves its pid to `devStand.json`.
 * @internal
 */
export const startServer = (
  state: DevStandState,
  info: DevStandInfo,
  attempt: number,
): DevStandServer => {
  const {args = [], command, cwd, env = process.env, shell} = state.options;
  const exitController = new AbortController();
  let spawnError: Error | undefined;

  writeLineToLog(
    state.logPath,
    `${SERVER_START_TEXT} (attempt ${attempt}): ${[command, ...args].join(' ')}`,
  );

  const child = spawn(command, args, {
    cwd,
    env,
    shell,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  pipeToLog(child.stdout, state.logPath);
  pipeToLog(child.stderr, state.logPath);

  child.once('error', (error) => {
    spawnError = error;
    exitController.abort();
  });
  child.once('exit', () => exitController.abort());

  writeDevStandInfo(state.runDirectory, {...info, serverPid: child.pid});

  const getExitReason = (): string | undefined => {
    if (spawnError !== undefined) {
      return `the server did not start: ${spawnError.message}`;
    }

    if (child.exitCode !== null) {
      return `the server exited with code ${child.exitCode}`;
    }

    if (child.signalCode !== null) {
      return `the server exited with signal ${child.signalCode}`;
    }

    return undefined;
  };

  return {child, exitSignal: exitController.signal, getExitReason};
};
