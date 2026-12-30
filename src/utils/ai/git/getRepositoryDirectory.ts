import {runGit} from './runGit';

/**
 * Get absolute path to the root of the git repository with the directory; throws, if there is no git or no repository.
 * @internal
 */
export const getRepositoryDirectory = (directory: string): string =>
  runGit(directory, ['rev-parse', '--show-toplevel']).trimEnd();
