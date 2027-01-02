type Subcommand = (args: readonly string[]) => Promise<number> | number;

/**
 * Loaders of subcommands: each subcommand module (with its dependencies) is loaded only when it is run.
 */
const subcommands: Readonly<Record<string, () => Promise<Subcommand>>> = {
  browser: async () => (await import('./browser')).browser,
  doc: async () => (await import('./doc')).doc,
  help: async () => (await import('./help')).help,
  script: async () => (await import('./script')).script,
  start: async () => (await import('./start')).start,
  state: async () => (await import('./state')).state,
  test: async () => (await import('./test')).test,
};

/**
 * Subcommand that creates AI pipeline run and writes its own events to its journal;
 * calls of all other subcommands are written to the journal of the run to which they belong.
 */
const startSubcommand = 'start';

/**
 * Runs `e2ed-ai` command with arguments; returns exit code.
 * Errors are printed to stderr (only their messages, without stack traces).
 * @internal
 */
export const runAiCommand = async (args: readonly string[]): Promise<number> => {
  const [subcommandName = 'help', ...subcommandArgs] = args;

  try {
    const loadSubcommand = subcommands[subcommandName];

    if (loadSubcommand === undefined) {
      throw new Error(
        `Unknown subcommand ${JSON.stringify(subcommandName)}; subcommands: ${Object.keys(subcommands).join(', ')} (see "e2ed-ai help")`,
      );
    }

    const subcommand = await loadSubcommand();

    if (subcommandName === startSubcommand) {
      const exitCodeOfSubcommand = await subcommand(subcommandArgs);

      return exitCodeOfSubcommand;
    }

    const {runCommandWithJournal} = await import('./runCommandWithJournal');

    const exitCode = await runCommandWithJournal({
      args: subcommandArgs,
      command: subcommandName,
      run: subcommand,
    });

    return exitCode;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    process.stderr.write(`e2ed-ai ${subcommandName}: ${message}\n`);

    return 1;
  }
};
