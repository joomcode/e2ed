/**
 * Waits for the specified time.
 * @internal
 */
export const wait = (timeoutInMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, timeoutInMs);
  });
