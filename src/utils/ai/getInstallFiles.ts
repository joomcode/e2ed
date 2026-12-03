import {readdirSync} from 'node:fs';
import {join, relative} from 'node:path';

/**
 * Get paths of all files of the directory (recursively), relative to this directory.
 * @internal
 */
export const getInstallFiles = (directory: string): readonly string[] =>
  readdirSync(directory, {recursive: true, withFileTypes: true})
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
    .sort();
