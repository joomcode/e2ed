import {join} from 'node:path';

import {getE2edDirectory} from './getE2edDirectory';

/**
 * Get absolute path to the directory with base documents of AI pipeline in installed `e2ed`.
 * @internal
 */
export const getAiDocumentsDirectory = (): string => join(getE2edDirectory(), 'ai');
