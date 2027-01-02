import {PROJECT_PATHSPECS} from './constants';
import {writePatch} from './writePatch';

type Options = Readonly<{
  env: Readonly<Record<string, string>>;
  /**
   * Commit or tree, relative to which the changes are shown.
   */
  from: string;
  patchPath: string;
  projectDirectory: string;
  /**
   * Tree with the changes (from `writeWorkingTree`, which also gives `env`).
   */
  tree: string;
}>;

/**
 * Writes patch with the changes of the project between two git trees, without the content of binary files.
 * @internal
 */
export const writeTreesPatch = ({env, from, patchPath, projectDirectory, tree}: Options): void =>
  writePatch({isBinary: false, patchPath}, (addDiff) =>
    addDiff({args: [from, tree, '--', ...PROJECT_PATHSPECS], cwd: projectDirectory, env}),
  );
