import {getAiRunDirectory} from './getAiRunDirectory';
import {getAiStateChange} from './getAiStateChange';
import {getProjectDirectory} from './getProjectDirectory';
import {getStateChangeEvent} from './getStateChangeEvent';
import {getStateValue} from './getStateValue';
import {readAiState} from './readAiState';
import {writeResultPatches} from './snapshot';
import {updateAiState} from './updateAiState';

/**
 * Fields of the state, a change of which is the end of a part of the work: the changes of the project are saved then.
 */
const fieldsWithPatches: readonly string[] = ['phase', 'status'];

/**
 * Subcommand `e2ed-ai state <aiRunId> [set|append|delete <key> [<value> | --file <path>]]`:
 * prints state of AI pipeline run, or changes one field of it (and prints one line about the change).
 * @internal
 */
export const state = (args: readonly string[]): number => {
  const [aiRunId, action, key, ...valueArgs] = args;
  const {restArgs, value} = getStateValue(valueArgs);

  if (restArgs.length > 0 || (action !== undefined && key === undefined)) {
    throw new Error(
      'Usage: e2ed-ai state <aiRunId> [set <key> <value> | append <key> <value> | delete <key>], where <value> may be "--file <path>" (see "e2ed-ai help state")',
    );
  }

  const projectDirectory = getProjectDirectory(process.cwd());
  const runDirectory = getAiRunDirectory(projectDirectory, aiRunId);

  if (action === undefined || key === undefined) {
    process.stdout.write(`${JSON.stringify(readAiState(runDirectory), null, 2)}\n`);

    return 0;
  }

  const getNewState = getAiStateChange({action, key, value});

  if (fieldsWithPatches.includes(key)) {
    const previousState = readAiState(runDirectory);

    if (previousState.specPath !== undefined) {
      writeResultPatches({projectDirectory, runDirectory, state: previousState});
    }
  }

  updateAiState(runDirectory, getNewState, getStateChangeEvent(action, key));

  process.stdout.write(`State is changed: ${action} "${key}"\n`);

  return 0;
};
