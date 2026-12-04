import {readdirSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Get paths of all files in directory (recursively).
 * @internal
 */
export const getFilePaths = (directory: string): readonly string[] =>
  readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const path = join(directory, entry.name);

    return entry.isDirectory() ? getFilePaths(path) : [path];
  });
