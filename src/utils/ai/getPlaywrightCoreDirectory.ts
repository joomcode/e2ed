import {dirname} from 'node:path';

import {getPlaywrightTestDirectory} from './getPlaywrightTestDirectory';

/**
 * Get absolute path to the directory of `playwright-core` package
 * (resolved through `@playwright/test` and `playwright`, so it works with any package manager).
 * @internal
 */
export const getPlaywrightCoreDirectory = (): string => {
  const playwrightDirectory = dirname(
    require.resolve('playwright/package.json', {paths: [getPlaywrightTestDirectory()]}),
  );

  return dirname(require.resolve('playwright-core/package.json', {paths: [playwrightDirectory]}));
};
