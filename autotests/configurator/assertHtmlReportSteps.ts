import {TestRunStatus} from 'e2ed/constants';
import {
  getCodeReport,
  getHtmlReportReference,
  getHtmlReportStepsWithReference,
  getStepComparisonErrors,
  getTestReference,
  getTestStepsWithReference,
} from 'e2ed/utils/parse';

import type {DoAfterPack} from 'autotests/configurator';
import type {FullTestRun, SourcePath} from 'e2ed/types';

/**
 * Asserts that the top-level steps of each passed test in HTML report (in its last retry)
 * match the steps of this test in the code.
 */
export const assertHtmlReportSteps: DoAfterPack = async (liteReport, projectFullTestRuns) => {
  const lastTestRuns = new Map<string, FullTestRun>();

  for (const projectFullTestRun of projectFullTestRuns) {
    const fullTestRun = projectFullTestRun as unknown as FullTestRun;
    const previousTestRun = lastTestRuns.get(fullTestRun.filePath);

    if (previousTestRun === undefined || previousTestRun.retryIndex < fullTestRun.retryIndex) {
      lastTestRuns.set(fullTestRun.filePath, fullTestRun);
    }
  }

  const codeReport = await getCodeReport();
  const {testIdentifierKey} = codeReport;
  const errors: string[] = [];

  for (const fullTestRun of lastTestRuns.values()) {
    if (fullTestRun.status !== TestRunStatus.Passed) {
      continue;
    }

    const htmlReportReference = getHtmlReportReference(fullTestRun, testIdentifierKey);
    const test = codeReport.tests[fullTestRun.filePath as string as SourcePath];

    if (test === undefined) {
      errors.push(
        `The ${htmlReportReference} is absent from the code report (test files are read by allTestFileGlobs from autotests/projectSettings.json).`,
      );

      continue;
    }

    errors.push(
      ...getStepComparisonErrors({
        actualLabel: 'test in HTML report',
        actualReference: htmlReportReference,
        actualSteps: getHtmlReportStepsWithReference(fullTestRun),
        expectedLabel: 'test',
        expectedReference: getTestReference(test, testIdentifierKey),
        expectedSteps: getTestStepsWithReference(test),
      }),
    );
  }

  if (errors.length === 0) {
    return;
  }

  const hasFailedTests = liteReport.failedTestsMainParams.length > 0;

  const preamble = [
    hasFailedTests
      ? 'Some tests of this run failed (see their errors above). In addition, the check of test steps in the HTML report failed.'
      : 'All tests of this run passed, but the check of test steps in the HTML report failed, so the run is considered failed.',
    'This check (assertHtmlReportSteps in doAfterPack) runs after all tests have finished.',
    'For each passed test (its last retry), the top-level steps actually executed in the run (Given, When, Then, And, But, Star)',
    'must match the step calls written in the test code: the same kinds and texts of steps, in the same order, the same number of times.',
    'A mismatch usually means that a step call in the test code is inside a loop, a condition, a callback or a helper function,',
    'or that the text of a step is not a plain string literal, so the steps executed in the run differ from the steps written in the code.',
    `Mismatches found (${errors.length}):`,
  ].join('\n');

  const message = [preamble, ...errors.map((error, index) => `${index + 1}. ${error}`)].join(
    '\n\n',
  );

  // eslint-disable-next-line no-console
  console.error(`\n${message}\n`);

  throw new Error(message);
};
