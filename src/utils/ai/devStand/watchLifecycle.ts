import {watchParentProcess} from '../watchParentProcess';

import {STOP_SIGNALS} from './constants';
import {stop} from './stop';

import type {DevStandState} from '../../../types/internal';

const ignoreError = (): void => {};

/**
 * Stops the dev stand on signals and when its parent process (the agent session that started it) is gone;
 * returns function that removes these watchers.
 * @internal
 */
export const watchLifecycle = (state: DevStandState): (() => void) => {
  const listeners = STOP_SIGNALS.map((signal) => {
    const listener = (): void => void stop(state, `got ${signal}`);

    // The signal may come twice (from the terminal and from the parent process): the second one must not kill the process.
    process.on(signal, listener);

    return [signal, listener] as const;
  });

  // The output may be lost when the parent process (the agent session) is gone.
  process.stdout.on('error', ignoreError);
  process.stderr.on('error', ignoreError);

  const stopWatchingParent = watchParentProcess(
    (parentPid) => void stop(state, `the parent process ${parentPid} is gone`),
  );

  return () => {
    stopWatchingParent();

    for (const [signal, listener] of listeners) {
      process.off(signal, listener);
    }
  };
};
