import {E2edError} from 'e2ed/utils';
import {getHtmlReportStepsErrors} from 'e2ed/utils/parse';

import type {DoAfterPack} from 'autotests/configurator/types';

/**
 * Asserts that all top-level steps of each passed test in HTML report (in its last retry)
 * are exactly the project steps of this test in the code.
 */
export const assertHtmlReportSteps: DoAfterPack = (liteReport, fullTestRuns, codeReport) => {
  const errors = getHtmlReportStepsErrors({codeReport, fullTestRuns, skipTestsWithNoSteps: true});

  if (errors.length === 0) {
    return;
  }

  const hasFailedTests = liteReport.failedTestsMainParams.length > 0;

  const preamble = [
    hasFailedTests
      ? 'Some tests failed (see their errors above). In addition, the check of test steps in the HTML report failed after the run.'
      : 'All tests passed, but the check of test steps in the HTML report failed after the run.',
    'For each passed test, all top-level steps in the HTML report must be exactly the project steps from the test code',
    '(their kinds are set by stepTokens in autotests/projectSettings.json): the same texts in the same order.',
    'Any other top-level step (for example, an action, an assertion or a log outside the project steps) is forbidden,',
    'it is reported as an extra "Unknown" step: move such code inside the corresponding project step.',
    `Mismatches (${errors.length}):`,
  ].join('\n');

  const message = [preamble, ...errors.map((error, index) => `${index + 1}. ${error}`)].join(
    '\n\n',
  );

  // eslint-disable-next-line no-console
  console.error(`\n${message}\n`);

  throw new E2edError(message);
};
