import {getAiRunDirectory} from './getAiRunDirectory';
import {getProjectDirectory} from './getProjectDirectory';
import {addJournalEvent, printJournalProblem} from './journal';

type Options = Readonly<{
  args: readonly string[];
  command: string;
  run: (args: readonly string[]) => Promise<number> | number;
}>;

/**
 * Get directory of AI pipeline run by arguments of the command; `undefined`, if there is no such run
 * (then the command itself reports the error).
 */
const getRunDirectory = ([aiRunId]: readonly string[]): string | undefined => {
  try {
    return getAiRunDirectory(getProjectDirectory(process.cwd()), aiRunId);
  } catch {
    return undefined;
  }
};

/**
 * Runs the command of AI pipeline run with events about its start and end in the journal of this run.
 * Prints to stderr a line about the last processing of the journal, if it failed.
 * @internal
 */
export const runCommandWithJournal = async ({args, command, run}: Options): Promise<number> => {
  const runDirectory = getRunDirectory(args);

  if (runDirectory === undefined) {
    return run(args);
  }

  const startTimeInMs = Date.now();
  let error: string | undefined;
  let exitCode = 1;

  addJournalEvent(runDirectory, {args, command, event: 'commandStarted'});

  try {
    exitCode = await run(args);

    return exitCode;
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);

    throw cause;
  } finally {
    addJournalEvent(runDirectory, {
      args,
      command,
      durationInMs: Date.now() - startTimeInMs,
      error,
      event: 'commandEnded',
      exitCode,
    });
    printJournalProblem(runDirectory);
  }
};
