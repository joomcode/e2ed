/**
 * @file Pack of AI pipeline: `e2ed-ai test` runs tests by this pack.
 * Do not import anything (from `utils`, etc) into this file other than
 * the types and values from `../configurator`, `e2ed/configurator`
 * or other packs (because the pack is compiled separately from the tests themselves
 * and has separate TypeScript scope).
 */

import {
  AI_LITE_REPORT_FILE_NAME,
  AI_LOG_FILE_NAME,
  AI_REPORT_FILE_NAME,
  AI_TEST_FILE_GLOBS_VARIABLE_NAME,
} from 'e2ed/configurator';

import {pack as allTestsPack} from './allTests';

import type {Pack} from 'autotests/configurator/types';

const testFileGlobsJson = process.env[AI_TEST_FILE_GLOBS_VARIABLE_NAME];
const testFileGlobs =
  testFileGlobsJson === undefined
    ? allTestsPack.testFileGlobs
    : (JSON.parse(testFileGlobsJson) as readonly string[]);

/**
 * Maximum number of tests (browsers) running concurrently on the computer of a developer.
 */
const maxConcurrency = 8;

process.env['E2ED_ORIGIN'] ??= 'https://bing.com';

/**
 * Pack of AI pipeline (tests are set by `e2ed-ai test`).
 * All tests run concurrently (in explore mode each test keeps its browser open), skipped tests are run too.
 * Tests of e2ed open `https://bing.com`, as the commands `npm run test:*` do.
 */
export const pack: Pack = {
  ...allTestsPack,
  concurrency: Math.min(Math.max(testFileGlobs.length, 1), maxConcurrency),
  liteReportFileName: AI_LITE_REPORT_FILE_NAME,
  logFileName: AI_LOG_FILE_NAME,
  reportFileName: AI_REPORT_FILE_NAME,
  skipTests: [],
  testFileGlobs,
};
