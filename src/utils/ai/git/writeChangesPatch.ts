import {PROJECT_PATHSPECS} from './constants';
import {getNewFiles} from './getChangedFiles';
import {getRepositoryDirectory} from './getRepositoryDirectory';
import {writePatch} from './writePatch';

type Options = Readonly<{
  /**
   * Commit, relative to which the changes are shown (committed after it and not committed ones).
   */
  baseCommit: string;
  patchPath: string;
  projectDirectory: string;
}>;

/**
 * Exit code of `git diff --no-index`, if the files are different.
 */
const differentFilesExitCode = 1;

/**
 * Writes patch (for `git apply`) with all changes of the project relative to the base commit, with the new files
 * and the content of binary files. The index and the working copy are not touched.
 * @internal
 */
export const writeChangesPatch = ({baseCommit, patchPath, projectDirectory}: Options): void => {
  const repositoryDirectory = getRepositoryDirectory(projectDirectory);
  const newFiles = getNewFiles(projectDirectory, PROJECT_PATHSPECS);

  writePatch({isBinary: true, patchPath}, (addDiff) => {
    addDiff({args: [baseCommit, '--', ...PROJECT_PATHSPECS], cwd: projectDirectory});

    for (const newFile of newFiles) {
      addDiff({
        args: ['--no-index', '--', '/dev/null', newFile],
        cwd: repositoryDirectory,
        maxExitCode: differentFilesExitCode,
      });
    }
  });
};
