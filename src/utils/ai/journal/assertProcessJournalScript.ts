import {getProjectScriptPath} from '../getProjectScriptPath';

import {PROCESS_JOURNAL_SCRIPT_NAME} from './constants';

/**
 * Asserts that the project has the script `processJournal.mjs`, required for the pipeline.
 * @internal
 */
export const assertProcessJournalScript = (projectDirectory: string): void => {
  try {
    getProjectScriptPath(projectDirectory, PROCESS_JOURNAL_SCRIPT_NAME);
  } catch (error) {
    throw new Error(
      `The pipeline requires the project script "autotests/scripts/${PROCESS_JOURNAL_SCRIPT_NAME}.mjs", which processes the journal of the run (see "Connecting a project" in README of e2ed)`,
      {cause: error},
    );
  }
};
