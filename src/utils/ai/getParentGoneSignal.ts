import {watchParentProcess} from './watchParentProcess';

const ignoreError = (): void => {};

/**
 * Get signal that is aborted, when the parent process of the current process (the agent session) is gone.
 * The output may be lost then, so its errors are ignored.
 * @internal
 */
export const getParentGoneSignal = (): AbortSignal => {
  const controller = new AbortController();

  process.stdout.on('error', ignoreError);
  process.stderr.on('error', ignoreError);

  watchParentProcess((parentPid) =>
    controller.abort(new Error(`the parent process ${parentPid} (the agent session) is gone`)),
  );

  return controller.signal;
};
