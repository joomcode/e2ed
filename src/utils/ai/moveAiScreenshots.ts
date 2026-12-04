import {copyFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';
import {getFilePaths} from './getFilePaths';

/**
 * Moves screenshots, taken during tests run (on test errors and by tests themselves) in
 * `autotests/reports/screenshots`, to the directory `screenshots` of tests run of AI pipeline
 * (with the same relative paths, like `retry1/<test name>.1.viewport.png`); returns paths of moved screenshots.
 * @internal
 */
export const moveAiScreenshots = (
  projectDirectory: string,
  testsRunDirectory: string,
  startedAt: Date,
): readonly string[] => {
  const screenshotsDirectory = join(
    projectDirectory,
    AUTOTESTS_DIRECTORY_NAME,
    'reports',
    'screenshots',
  );

  if (!existsSync(screenshotsDirectory)) {
    return [];
  }

  const sourcePaths = getFilePaths(screenshotsDirectory)
    .filter((path) => statSync(path).mtimeMs >= startedAt.getTime())
    .sort();

  return sourcePaths.map((sourcePath) => {
    const targetPath = join(
      testsRunDirectory,
      'screenshots',
      relative(screenshotsDirectory, sourcePath),
    );

    mkdirSync(dirname(targetPath), {recursive: true});

    try {
      renameSync(sourcePath, targetPath);
    } catch {
      copyFileSync(sourcePath, targetPath);
      rmSync(sourcePath);
    }

    return targetPath;
  });
};
