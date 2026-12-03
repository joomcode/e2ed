import {join} from 'node:path';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';

/**
 * Get absolute path to the directory with all AI pipeline runs of the project.
 * @internal
 */
export const getAiRunsDirectory = (projectDirectory: string): string =>
  join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'reports', 'ai');
