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

const isExplore = Boolean(process.env['E2ED_EXPLORE']);

/**
 * Pack of AI pipeline (tests are set by `e2ed-ai test`).
 * In explore mode each test keeps its browser open, so all tests should run concurrently.
 */
export const pack: Pack = {
  ...allTestsPack,
  concurrency: isExplore ? Math.max(testFileGlobs.length, 1) : allTestsPack.concurrency,
  liteReportFileName: AI_LITE_REPORT_FILE_NAME,
  logFileName: AI_LOG_FILE_NAME,
  reportFileName: AI_REPORT_FILE_NAME,
  testFileGlobs,
};
