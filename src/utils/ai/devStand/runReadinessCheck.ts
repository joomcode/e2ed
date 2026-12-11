import {DEFAULT_CHECK_INTERVAL_IN_MS, SERVER_ERROR_STATUS} from './constants';
import {wait} from './wait';

import type {DevStandReadinessCheck, DevStandServer} from '../../../types/internal';

type Result = Readonly<{isFinal: boolean; reason: string | undefined}>;

/**
 * Default readiness of the server by response: status below 500.
 */
const isReadyByDefault = (response: Response): string | true =>
  response.status < SERVER_ERROR_STATUS
    ? true
    : `${response.url} answered with status ${response.status}`;

/**
 * Makes one request of the check: `reason` is `undefined` when the server is ready.
 */
const request = async (
  check: DevStandReadinessCheck,
  server: DevStandServer,
  timeoutInMs: number,
): Promise<Result> => {
  try {
    const response = await fetch(check.url, {
      signal: AbortSignal.any([server.exitSignal, AbortSignal.timeout(timeoutInMs)]),
    });
    const isReady = await (check.isReady ?? isReadyByDefault)(response);

    await response.body?.cancel().catch(() => {});

    if (isReady === true) {
      return {isFinal: true, reason: undefined};
    }

    return isReady === false
      ? {isFinal: false, reason: `${check.url} answered with status ${response.status}`}
      : {isFinal: true, reason: isReady};
  } catch (error) {
    const {cause} = error as {cause?: unknown};
    const message = error instanceof Error ? error.message : String(error);

    return {
      isFinal: false,
      reason: cause instanceof Error ? `${message} (${cause.message})` : message,
    };
  }
};

/**
 * Repeats requests of the readiness check until the server is ready, or the timeout,
 * or the exit of the server; returns the reason why the server is not ready, or `undefined`.
 * @internal
 */
export const runReadinessCheck = async (
  check: DevStandReadinessCheck,
  server: DevStandServer,
): Promise<string | undefined> => {
  const endTimeInMs = Date.now() + check.timeoutInMs;
  let lastReason = 'no answer';

  for (;;) {
    const exitReason = server.getExitReason();

    if (exitReason !== undefined) {
      return exitReason;
    }

    const restInMs = endTimeInMs - Date.now();

    if (restInMs <= 0) {
      return `${check.url} is not ready in ${check.timeoutInMs / 1_000}s (${lastReason})`;
    }

    const {isFinal, reason} = await request(check, server, restInMs);

    if (isFinal) {
      return reason;
    }

    lastReason = reason ?? lastReason;

    await wait(Math.min(check.intervalInMs ?? DEFAULT_CHECK_INTERVAL_IN_MS, restInMs));
  }
};
