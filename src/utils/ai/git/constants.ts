/**
 * Environment variables of git commands: they should not write to the repository (even refresh its index).
 * @internal
 */
export const GIT_ENV: Readonly<Record<string, string>> = {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  GIT_OPTIONAL_LOCKS: '0',
};
