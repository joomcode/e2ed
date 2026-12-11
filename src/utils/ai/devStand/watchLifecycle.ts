import {PARENT_CHECK_INTERVAL_IN_MS, STOP_SIGNALS} from './constants';
import {isProcessAlive} from './isProcessAlive';
import {stop} from './stop';

import type {DevStandState} from '../../../types/internal';

const ignoreError = (): void => {};

/**
 * Stops the dev stand on signals and when its parent process (the agent session that started it) is gone;
 * returns function that removes these watchers.
 * @internal
 */
export const watchLifecycle = (state: DevStandState): (() => void) => {
  const parentPid = process.ppid;
  const listeners = STOP_SIGNALS.map((signal) => {
    const listener = (): void => void stop(state, `got ${signal}`);

    process.once(signal, listener);

    return [signal, listener] as const;
  });

  // The output may be lost when the parent process (the agent session) is gone.
  process.stdout.on('error', ignoreError);
  process.stderr.on('error', ignoreError);

  const interval = setInterval(() => {
    if (process.ppid !== parentPid || !isProcessAlive(parentPid)) {
      void stop(state, `the parent process ${parentPid} is gone`);
    }
  }, PARENT_CHECK_INTERVAL_IN_MS);

  interval.unref();

  return () => {
    clearInterval(interval);

    for (const [signal, listener] of listeners) {
      process.off(signal, listener);
    }
  };
};
