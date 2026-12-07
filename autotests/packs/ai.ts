/**
 * @file Pack of AI pipeline: `e2ed-ai test` runs tests by this pack.
 * Do not import anything (from `utils`, etc) into this file other than
 * the types and values from `../configurator`, `e2ed/configurator`
 * or other packs (because the pack is compiled separately from the tests themselves
 * and has separate TypeScript scope).
 */

import {AI_LITE_REPORT_FILE_NAME, AI_LOG_FILE_NAME, AI_REPORT_FILE_NAME} from 'e2ed/configurator';

import {pack as allTestsPack} from './allTests';

import type {Pack} from 'autotests/configurator/types';

/**
 * Test files of the run: JSON array of test files (or globs) in the environment variable `E2ED_TEST_FILE_GLOBS`
 * (`e2ed-ai test` sets it), or all tests of the main pack.
 */
const testFileGlobsJson = process.env['E2ED_TEST_FILE_GLOBS'];
const testFileGlobs =
  testFileGlobsJson === undefined
    ? allTestsPack.testFileGlobs
    : (JSON.parse(testFileGlobsJson) as readonly string[]);

/**
 * Maximum number of tests (browsers) running concurrently on the computer of a developer.
 */
const maxConcurrency = 2;

/**
 * Explicit number of tests (browsers) running concurrently, instead of the computed one
 * (the number of tests, but at most `maxConcurrency`): optional environment variable `E2ED_AI_CONCURRENCY`,
 * a positive integer. For example, `E2ED_AI_CONCURRENCY=1` runs tests one by one,
 * if concurrent tests interfere with each other on this computer.
 */
const explicitConcurrency = process.env['E2ED_AI_CONCURRENCY'];

/**
 * Get the number of tests running concurrently.
 */
const getConcurrency = (): number => {
  if (explicitConcurrency === undefined || explicitConcurrency === '') {
    return Math.min(Math.max(testFileGlobs.length, 1), maxConcurrency);
  }

  const concurrency = Number(explicitConcurrency);

  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(
      `E2ED_AI_CONCURRENCY should be a positive integer, but got "${explicitConcurrency}"`,
    );
  }

  return concurrency;
};

process.env['E2ED_ORIGIN'] ??= 'https://bing.com';

/**
 * Pack of AI pipeline (tests are set by `e2ed-ai test`).
 * At most `maxConcurrency` tests run at once, or `E2ED_AI_CONCURRENCY` tests, if it is set
 * (in explore mode each test keeps its browser open), skipped tests are run too.
 * Timeouts are the same as in the main pack `allTests` (they are not overridden here).
 * Tests of e2ed open `https://bing.com`, as the commands `npm run test:*` do.
 */
export const pack: Pack = {
  ...allTestsPack,
  concurrency: getConcurrency(),
  liteReportFileName: AI_LITE_REPORT_FILE_NAME,
  logFileName: AI_LOG_FILE_NAME,
  reportFileName: AI_REPORT_FILE_NAME,
  skipTests: [],
  testFileGlobs,
};
