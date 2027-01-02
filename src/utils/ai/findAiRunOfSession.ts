import {getAgentSessionId} from './agent';
import {findUnfinishedAiRun} from './findUnfinishedAiRun';
import {getProjectDirectory} from './getProjectDirectory';
import {readJournalEvents} from './journal';

/**
 * Finds the directory of the unfinished AI pipeline run, on which the current agent session works
 * (by the journals of the runs): for commands without the identifier of the run.
 * @internal
 */
export const findAiRunOfSession = (): string | undefined => {
  const sessionId = getAgentSessionId();

  if (sessionId === undefined) {
    return undefined;
  }

  return findUnfinishedAiRun(getProjectDirectory(process.cwd()), ({runDirectory}) =>
    readJournalEvents(runDirectory).some(({agentSessionId}) => agentSessionId === sessionId),
  )?.runDirectory;
};
