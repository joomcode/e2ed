import {isProcessAlive} from './isProcessAlive';

const checkIntervalInMs = 5_000;

/**
 * Calls the function (once), when the parent process of the current process is gone;
 * returns function that stops watching. On Windows `process.ppid` does not change, so the parent itself is checked too.
 * @internal
 */
export const watchParentProcess = (onParentGone: (parentPid: number) => void): (() => void) => {
  const parentPid = process.ppid;

  const interval = setInterval(() => {
    if (process.ppid !== parentPid || !isProcessAlive(parentPid)) {
      clearInterval(interval);
      onParentGone(parentPid);
    }
  }, checkIntervalInMs);

  interval.unref();

  return () => clearInterval(interval);
};
