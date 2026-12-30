import {relative, sep} from 'node:path';

import {getChangedFiles, getRepositoryDirectory, runGit} from '../git';

import type {AiRunGitEnvironment} from '../../../types/internal';

/**
 * Get description of the working copy, in which AI pipeline run is started or continued.
 * @internal
 */
export const getGitEnvironment = (projectDirectory: string): AiRunGitEnvironment => {
  const repositoryDirectory = getRepositoryDirectory(projectDirectory);
  const projectPath = relative(repositoryDirectory, projectDirectory).split(sep).join('/');

  return {
    branch: runGit(projectDirectory, ['rev-parse', '--abbrev-ref', 'HEAD']).trimEnd(),
    changedFilesOutsideProject:
      projectPath === ''
        ? []
        : getChangedFiles(repositoryDirectory).filter(
            (path) => !path.startsWith(`${projectPath}/`),
          ),
    commit: runGit(projectDirectory, ['rev-parse', 'HEAD']).trimEnd(),
  };
};
