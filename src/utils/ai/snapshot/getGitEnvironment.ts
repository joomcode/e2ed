import {getChangedFiles, getRepositoryDirectory, runGit} from '../git';

import type {AiRunGitEnvironment} from '../../../types/internal';

/**
 * Get description of the working copy, in which AI pipeline run is started or continued.
 * @internal
 */
export const getGitEnvironment = (projectDirectory: string): AiRunGitEnvironment => {
  // path of the project in the repository with a slash at the end (empty, if the project is the root of the repository);
  // it is taken from git, because the path to the project may go through a symbolic link
  const projectPrefix = runGit(projectDirectory, ['rev-parse', '--show-prefix']).trimEnd();

  return {
    branch: runGit(projectDirectory, ['rev-parse', '--abbrev-ref', 'HEAD']).trimEnd(),
    changedFilesOutsideProject:
      projectPrefix === ''
        ? []
        : getChangedFiles(getRepositoryDirectory(projectDirectory), ['.']).filter(
            (path) => !path.startsWith(projectPrefix),
          ),
    commit: runGit(projectDirectory, ['rev-parse', 'HEAD']).trimEnd(),
  };
};
