import {printLine} from './printLine';
import {runReadinessCheck} from './runReadinessCheck';
import {getRunToLog} from './runToLog';
import {startServer} from './startServer';
import {stopProcess} from './stopProcess';
import {writeLineToLog} from './writeToLog';

import type {DevStandInfo, DevStandServer, DevStandState} from '../../../types/internal';

/**
 * Runs readiness checks one after another; returns the reason why the server is not ready, or `undefined`.
 */
const waitForReadiness = async (
  state: DevStandState,
  server: DevStandServer,
): Promise<string | undefined> => {
  for (const check of state.options.readinessChecks) {
    const reason = await runReadinessCheck(check, server);

    if (reason !== undefined) {
      return reason;
    }
  }

  return undefined;
};

/**
 * Starts the server in attempts (with repair between them) until it is ready;
 * returns the reason why it is not ready, or `undefined` when it is ready (or the dev stand is stopping).
 * @internal
 */
export const startUntilReady = async (
  state: DevStandState,
  info: DevStandInfo,
): Promise<string | undefined> => {
  const {maxAttempts = state.options.repair === undefined ? 1 : 2, repair} = state.options;

  for (let attempt = 1; ; attempt += 1) {
    const server = startServer(state, info, attempt);

    // eslint-disable-next-line no-param-reassign
    state.server = server;

    const reason = await waitForReadiness(state, server);

    if (reason === undefined || state.stopReason !== undefined) {
      return undefined;
    }

    printLine(state, `attempt ${attempt} failed: ${reason}`, true);
    writeLineToLog(state.logPath, `attempt ${attempt} failed: ${reason}`);

    await stopProcess(server.child);

    if (attempt >= maxAttempts || state.stopReason !== undefined) {
      return reason;
    }

    if (repair !== undefined) {
      const isRepaired = await repair({reason, runToLog: getRunToLog(state)});

      if (state.stopReason !== undefined) {
        return undefined;
      }

      if (!isRepaired) {
        return `the repair failed after: ${reason}`;
      }
    }
  }
};
