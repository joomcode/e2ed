import {readFileSync} from 'node:fs';
import {join} from 'node:path';

import {getIsInHistory} from '../git';

import {collectData} from './collectData';
import {ENVIRONMENT_FILE_NAME, STARTS_DIRECTORY_NAME} from './constants';

import type {AiRunEnvironment} from '../../../types/internal';

const firstStartDirectoryName = '01';

/**
 * Get commit, relative to which the changes of AI pipeline run are shown: the commit of the first start of the run,
 * so changes that a human has committed during the run are also included.
 * If this commit is unknown or is not in the history of `HEAD` any more (for example, after a rebase),
 * writes this to the journal and returns `HEAD`.
 * @internal
 */
export const getBaseCommit = (projectDirectory: string, runDirectory: string): string => {
  let baseCommit = 'HEAD';

  collectData(runDirectory, 'commit of the start for patches (HEAD is used)', () => {
    const {git} = JSON.parse(
      readFileSync(
        join(runDirectory, STARTS_DIRECTORY_NAME, firstStartDirectoryName, ENVIRONMENT_FILE_NAME),
        'utf8',
      ),
    ) as AiRunEnvironment;

    if (git === undefined) {
      throw new Error('the first start of the run has no data from git');
    }

    if (!getIsInHistory(projectDirectory, git.commit)) {
      throw new Error(`commit ${git.commit} is not in the history of HEAD`);
    }

    baseCommit = git.commit;
  });

  return baseCommit;
};
