type Return = Readonly<{env: Readonly<Record<string, string>>; restArgs: readonly string[]}>;

const envFlag = '--env';
const envValueRegExp = /^([A-Za-z_]\w*)=([\s\S]*)$/;

/**
 * Get environment variables from flags `--env <NAME>=<value>` (there may be several of them) and the other arguments.
 * With `isLeadingOnly`, takes only the flags before the first other argument.
 * @internal
 */
export const getEnvArgs = (args: readonly string[], isLeadingOnly = false): Return => {
  const env: Record<string, string> = {};
  const restArgs: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';

    if (arg !== envFlag || (isLeadingOnly && restArgs.length > 0)) {
      restArgs.push(arg);

      continue;
    }

    index += 1;

    const [, name, value] = envValueRegExp.exec(args[index] ?? '') ?? [];

    if (name === undefined || value === undefined) {
      throw new Error(
        `Flag "${envFlag}" requires <NAME>=<value> after it, but got ${JSON.stringify(args[index])}`,
      );
    }

    env[name] = value;
  }

  return {env, restArgs};
};
