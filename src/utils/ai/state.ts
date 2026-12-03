import {E2edError} from '../error';

import {getAiRunDirectory} from './getAiRunDirectory';
import {getAiStateChange} from './getAiStateChange';
import {getProjectDirectory} from './getProjectDirectory';
import {readAiState} from './readAiState';
import {updateAiState} from './updateAiState';

/**
 * Subcommand `e2ed-ai state <aiRunId> [set|append|delete <key> [<value>]]`:
 * prints state of AI pipeline run, or changes one field of it and prints new state.
 * @internal
 */
export const state = (args: readonly string[]): number => {
  const [aiRunId, action, key, value, ...restArgs] = args;

  if (restArgs.length > 0 || (action !== undefined && key === undefined)) {
    throw new E2edError(
      'Usage: e2ed-ai state <aiRunId> [set <key> <value> | append <key> <value> | delete <key>] (see "e2ed-ai help state")',
    );
  }

  const runDirectory = getAiRunDirectory(getProjectDirectory(process.cwd()), aiRunId);
  const newState =
    action === undefined || key === undefined
      ? readAiState(runDirectory)
      : updateAiState(runDirectory, getAiStateChange({action, key, value}));

  process.stdout.write(`${JSON.stringify(newState, null, 2)}\n`);

  return 0;
};
