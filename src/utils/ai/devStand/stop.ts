import {printLine} from './printLine';
import {stopProcess} from './stopProcess';
import {writeLineToLog} from './writeToLog';

import type {DevStandState} from '../../../types/internal';

/**
 * Stops the dev stand by the reason (once): waits for the running command of repair (it is never interrupted),
 * stops the server and finishes the dev stand with exit code 0.
 * @internal
 */
export const stop = async (state: DevStandState, reason: string): Promise<void> => {
  if (state.stopReason !== undefined || state.exitCode !== undefined) {
    return;
  }

  // eslint-disable-next-line no-param-reassign
  state.stopReason = reason;

  const line = `stopping: ${reason}${state.repairCommand === undefined ? '' : '; waiting for the repair to finish'}`;

  printLine(state, line);
  writeLineToLog(state.logPath, line);

  try {
    await state.repairCommand;

    if (state.server !== undefined) {
      await stopProcess(state.server.child);
    }
  } finally {
    state.finish(0);
  }
};
