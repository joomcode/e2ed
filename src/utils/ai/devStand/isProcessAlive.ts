/**
 * Returns `true` if the process with this pid is alive.
 * @internal
 */
export const isProcessAlive = (pid: number | undefined): boolean => {
  if (pid === undefined) {
    return false;
  }

  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return (error as {code?: unknown}).code === 'EPERM';
  }
};
