import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

import {E2edError} from '../error';

import {getProjectRelativePath} from './getProjectRelativePath';

const globCharactersRegExp = /[*?[\]{}!]/;

/**
 * Get test file globs relative to the project directory (from paths relative to the current directory).
 * Paths without glob characters should be existing files.
 * @internal
 */
export const getTestFileGlobs = (
  projectDirectory: string,
  testFiles: readonly string[],
): readonly string[] =>
  testFiles.map((testFile) => {
    const absolutePath = resolve(testFile);

    if (!globCharactersRegExp.test(testFile) && !existsSync(absolutePath)) {
      throw new E2edError(`Test file "${absolutePath}" does not exist`);
    }

    return getProjectRelativePath(projectDirectory, absolutePath);
  });
