import {dirname} from 'node:path';

/**
 * Get absolute path to the directory of `@playwright/test` package (dependency of `e2ed`).
 * @internal
 */
export const getPlaywrightTestDirectory = (): string =>
  dirname(require.resolve('@playwright/test/package.json'));
