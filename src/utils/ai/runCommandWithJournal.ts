import {UNFINISHED_AI_RUN_STATUSES} from './constants';
import {findAiRunOfSession} from './findAiRunOfSession';
import {getAiRunDirectory} from './getAiRunDirectory';
import {getProjectDirectory} from './getProjectDirectory';
import {addJournalEvent, addJournalEventAndWait, printJournalProblem} from './journal';
import {readAiState} from './readAiState';

import type {AiJournalEventData} from '../../types/internal';

type Options = Readonly<{
  args: readonly string[];
  command: string;
  run: (args: readonly string[]) => Promise<number> | number;
}>;

/**
 * Commands without the identifier of AI pipeline run in their arguments.
 */
const commandsWithoutRunId: readonly string[] = ['doc', 'help'];

/**
 * Get directory of AI pipeline run by arguments of the command (or, for commands without the identifier of the run,
 * by the agent session); `undefined`, if there is no such run (then the command itself reports the error, if it is one).
 */
const getRunDirectory = ({args: [aiRunId], command}: Options): string | undefined => {
  try {
    if (commandsWithoutRunId.includes(command)) {
      return findAiRunOfSession();
    }

    return getAiRunDirectory(getProjectDirectory(process.cwd()), aiRunId);
  } catch {
    return undefined;
  }
};

/**
 * Returns `true`, if the command has ended the run of the pipeline (`state <aiRunId> set status finished|stopped`).
 */
const getIsRunEnded = (runDirectory: string, {args, command}: Options): boolean => {
  const [, action, key] = args;

  if (command !== 'state' || action !== 'set' || key !== 'status') {
    return false;
  }

  const {specPath, status} = readAiState(runDirectory);

  return specPath !== undefined && !UNFINISHED_AI_RUN_STATUSES.includes(status);
};

/**
 * Runs the command with events about its start and end in the journal of AI pipeline run, to which the command belongs
 * (if there is one).
 * Prints to stderr a line about the last processing of the journal, if it failed.
 * The command that ends the run of the pipeline waits until the project script has processed the whole journal,
 * and fails (with exit code 1), if it is not processed.
 * @internal
 */
export const runCommandWithJournal = async (options: Options): Promise<number> => {
  const {args, command, run} = options;
  const runDirectory = getRunDirectory(options);

  if (runDirectory === undefined) {
    return run(args);
  }

  const startTimeInMs = Date.now();
  const getEndEvent = (exitCode: number, error?: string): AiJournalEventData => ({
    args,
    command,
    durationInMs: Date.now() - startTimeInMs,
    error,
    event: 'commandEnded',
    exitCode,
  });

  addJournalEvent(runDirectory, {args, command, event: 'commandStarted'});

  try {
    const exitCode = await run(args);

    if (!getIsRunEnded(runDirectory, options)) {
      addJournalEvent(runDirectory, getEndEvent(exitCode));
      printJournalProblem(runDirectory);

      return exitCode;
    }
  } catch (error) {
    addJournalEvent(
      runDirectory,
      getEndEvent(1, error instanceof Error ? error.message : String(error)),
    );
    printJournalProblem(runDirectory);

    throw error;
  }

  const {endReason, isSucceeded, outputPath} = await addJournalEventAndWait(
    runDirectory,
    getEndEvent(0),
  );

  if (isSucceeded) {
    process.stdout.write('The journal of the run is processed by processJournal.mjs\n');

    return 0;
  }

  process.stderr.write(
    `[journal] The status is set, but the journal of the run is not processed by processJournal.mjs (${endReason}); its output: "${outputPath}" (see "Journal" in the document "e2ed-ai")\n`,
  );

  return 1;
};
