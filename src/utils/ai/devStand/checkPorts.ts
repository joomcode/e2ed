import {LEFT_OVER_STATUSES} from './constants';
import {writeDevStandInfo} from './devStandInfo';
import {findPortsOwner} from './findPortsOwner';
import {getDevStandAddress} from './getDevStandAddress';
import {isPortBusy} from './isPortBusy';
import {printLine} from './printLine';
import {stopLeftOverDevStand} from './stopLeftOverDevStand';
import {writeLineToLog} from './writeToLog';

import type {DevStandState} from '../../../types/internal';

type Owner = NonNullable<ReturnType<typeof findPortsOwner>>;

/**
 * Result of the check of the ports, busy by the dev stand of this working copy:
 * the exit code, or the reason why the dev stand cannot start, or `undefined`, if the ports are released.
 */
const checkOwner = async (
  state: DevStandState,
  {info, status}: Owner,
): Promise<number | string | undefined> => {
  const {options} = state;
  const description = `dev stand of run ${info.aiRunId} (status ${status}, pid ${info.pid})`;

  if (info.aiRunId === state.aiRunId) {
    printLine(state, `already running: ${info.url} (pid ${info.pid})`);

    return 0;
  }

  if (LEFT_OVER_STATUSES.includes(status)) {
    printLine(state, `stopping the left over ${description}`);
    writeLineToLog(state.logPath, `stopping the left over ${description}`);

    const isStopped = await stopLeftOverDevStand(info, options.ports);

    return isStopped ? undefined : `the left over ${description} did not stop`;
  }

  if (info.url === options.url && info.description === options.description) {
    writeDevStandInfo(state.runDirectory, info);
    printLine(
      state,
      `already running: ${getDevStandAddress(info)}, the ${description}; log: ${info.logPath}`,
    );

    return 0;
  }

  return `the ${description}, ${getDevStandAddress(info)}; this run needs ${getDevStandAddress(options)}`;
};

/**
 * Checks the ports of the dev stand before its start: a left over dev stand of a finished run
 * is stopped, and a working dev stand of another run is used, if its URL and description are the same.
 * Returns the exit code, if the dev stand should not start (the ports are busy, or it is already running).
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
  const result =
    owner === undefined ? 'not a dev stand of this working copy' : await checkOwner(state, owner);

  if (typeof result !== 'string') {
    return result;
  }

  const line = `port ${busyPort} is busy: ${result}`;

  printLine(state, line, true);
  writeLineToLog(state.logPath, line);

  return 1;
};
