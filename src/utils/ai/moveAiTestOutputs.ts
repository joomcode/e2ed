import {cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync} from 'node:fs';
import {join} from 'node:path';

// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {INTERNAL_DIRECTORY_NAME} from '../../constants/paths';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';
import {getFilePaths} from './getFilePaths';

type Return = Readonly<{
  testOutputsDirectory: string | undefined;
  testOutputsFilePaths: readonly string[];
}>;

/**
 * Moves directory (renames it, or copies and removes, if it is on another device).
 */
const moveDirectory = (sourcePath: string, targetPath: string): void => {
  try {
    renameSync(sourcePath, targetPath);
  } catch {
    cpSync(sourcePath, targetPath, {recursive: true});
    rmSync(sourcePath, {force: true, recursive: true});
  }
};

/**
 * Moves output directories of tests, created by Playwright in `autotests/reports/internal` during tests run
 * (with `trace.zip` and `error-context.md` of failed tests), to the directory `test-outputs`
 * of tests run of AI pipeline; returns this directory (if any output was moved) and paths of moved files.
 * @internal
 */
export const moveAiTestOutputs = (
  projectDirectory: string,
  testsRunDirectory: string,
  startedAt: Date,
): Return => {
  const internalDirectory = join(
    projectDirectory,
    AUTOTESTS_DIRECTORY_NAME,
    'reports',
    INTERNAL_DIRECTORY_NAME,
  );

  if (!existsSync(internalDirectory)) {
    return {testOutputsDirectory: undefined, testOutputsFilePaths: []};
  }

  const testOutputsDirectory = join(testsRunDirectory, 'test-outputs');
  const names = readdirSync(internalDirectory, {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => statSync(join(internalDirectory, name)).mtimeMs >= startedAt.getTime())
    .sort();

  for (const name of names) {
    mkdirSync(testOutputsDirectory, {recursive: true});
    moveDirectory(join(internalDirectory, name), join(testOutputsDirectory, name));
  }

  if (names.length === 0) {
    return {testOutputsDirectory: undefined, testOutputsFilePaths: []};
  }

  return {
    testOutputsDirectory,
    testOutputsFilePaths: [...getFilePaths(testOutputsDirectory)].sort(),
  };
};
