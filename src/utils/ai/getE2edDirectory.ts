import {join} from 'node:path';

/**
 * Get absolute path to the directory of installed `e2ed` package.
 * @internal
 */
export const getE2edDirectory = (): string => join(__dirname, '..', '..');
