import {isProcessAlive} from '../isProcessAlive';

import {DEFAULT_CHECK_INTERVAL_IN_MS, PORTS_RELEASE_TIMEOUT_IN_MS} from './constants';
import {isPortBusy} from './isPortBusy';
import {wait} from './wait';

import type {DevStandInfo} from '../../../types/internal';

/**
 * Stops the left over dev stand of another AI pipeline run (`SIGTERM` to its process, or to its server,
 * if the process of the dev stand itself is gone) and waits for the release of the ports;
 * returns `true` if the ports are released.
 * @internal
 */
export const stopLeftOverDevStand = async (
  info: DevStandInfo,
  ports: readonly number[],
): Promise<boolean> => {
  const pid = isProcessAlive(info.pid) ? info.pid : info.serverPid;

  if (pid !== undefined) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {}
  }

  const endTimeInMs = Date.now() + PORTS_RELEASE_TIMEOUT_IN_MS;

  while (Date.now() < endTimeInMs) {
    const busyPorts = await Promise.all(ports.map(isPortBusy));

    if (!busyPorts.includes(true)) {
      return true;
    }

    await wait(DEFAULT_CHECK_INTERVAL_IN_MS);
  }

  return false;
};
