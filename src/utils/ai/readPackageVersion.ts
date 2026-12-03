import {readFileSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Reads version of package from `package.json` in the package directory.
 * @internal
 */
export const readPackageVersion = (packageDirectory: string): string => {
  const packageJson = JSON.parse(readFileSync(join(packageDirectory, 'package.json'), 'utf8')) as {
    version?: unknown;
  };

  return typeof packageJson.version === 'string' ? packageJson.version : 'unknown';
};
