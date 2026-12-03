import {relative, sep} from 'node:path';

/**
 * Get path relative to the project directory, with `/` as separator (for messages and state).
 * @internal
 */
export const getProjectRelativePath = (projectDirectory: string, path: string): string =>
  relative(projectDirectory, path).split(sep).join('/');
