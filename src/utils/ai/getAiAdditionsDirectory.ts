import {join} from 'node:path';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';

/**
 * Get absolute path to the directory with project and local additions to AI pipeline documents.
 * @internal
 */
export const getAiAdditionsDirectory = (projectDirectory: string): string =>
  join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'ai');
