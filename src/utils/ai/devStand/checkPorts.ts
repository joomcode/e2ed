import {LEFT_OVER_STATUSES} from './constants';
import {findPortsOwner} from './findPortsOwner';
import {isPortBusy} from './isPortBusy';
import {printLine} from './printLine';
import {stopLeftOverDevStand} from './stopLeftOverDevStand';
import {writeLineToLog} from './writeToLog';

import type {DevStandState} from '../../../types/internal';

/**
 * Checks the ports of the dev stand before its start: a left over dev stand of a finished run is stopped;
 * returns the exit code, if the dev stand should not start (the ports are busy, or it is already running).
 * @internal
 */
export const checkPorts = async (state: DevStandState): Promise<number | undefined> => {
  const {ports} = state.options;
  const busyFlags = await Promise.all(ports.map(isPortBusy));
  const [busyPort] = ports.filter((_port, index) => busyFlags[index]);

  if (busyPort === undefined) {
    return undefined;
  }

  const owner = findPortsOwner(state.projectDirectory, ports);
  let line = `port ${busyPort} is busy: not a dev stand of the pipeline`;

  if (owner !== undefined) {
    const {info, status} = owner;
    const description = `dev stand of run ${info.aiRunId} (status ${status}, pid ${info.pid})`;

    if (info.aiRunId === state.aiRunId) {
      printLine(`already running: ${info.url} (pid ${info.pid})`);

      return 0;
    }

    line = `port ${busyPort} is busy: the ${description}`;

    if (LEFT_OVER_STATUSES.includes(status)) {
      printLine(`stopping the left over ${description}`);
      writeLineToLog(state.logPath, `stopping the left over ${description}`);

      if (await stopLeftOverDevStand(info, ports)) {
        return undefined;
      }

      line = `port ${busyPort} is busy: the left over ${description} did not stop`;
    }
  }

  printLine(line, true);
  writeLineToLog(state.logPath, line);

  return 1;
};
