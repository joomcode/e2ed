import {LOG_EVENT_STEP_TYPES_MAP, TestRunStatus} from '../../../constants/internal';

import {getHtmlReportStepsWithReference} from './getHtmlReportStepsWithReference';
import {getStepComparisonErrors} from './getStepComparisonErrors';
import {getTestInHtmlReportReference} from './getTestInHtmlReportReference';
import {getTestReference} from './getTestReference';
import {getTestStepsWithReference} from './getTestStepsWithReference';

import type {
  CodeReport,
  FullTestRun,
  SourcePath,
  TestMetaPlaceholder,
} from '../../../types/internal';

type Options<TestMeta> = Readonly<{
  codeReport: CodeReport;
  fullTestRuns: readonly FullTestRun<TestMeta>[];
  skipTestsWithIdentifiers?: readonly string[];
  skipTestsWithNoSteps?: boolean;
}>;

/**
 * Get errors of comparison between steps of tests in the code (from code report)
 * and steps of the same tests in HTML report (from full test runs).
 * Only the last retry of each test is checked, and only if it passed.
 * Optionally skips tests without project steps in HTML report (all top-level steps are `Unknown`)
 * and tests with the specified test identifiers.
 */
export const getHtmlReportStepsErrors = <TestMeta = TestMetaPlaceholder>({
  codeReport,
  fullTestRuns,
  skipTestsWithIdentifiers = [],
  skipTestsWithNoSteps = false,
}: Options<TestMeta>): readonly string[] => {
  const lastTestRuns = new Map<string, FullTestRun<TestMeta>>();

  for (const fullTestRun of fullTestRuns) {
    const previousTestRun = lastTestRuns.get(fullTestRun.filePath);

    if (previousTestRun === undefined || previousTestRun.retryIndex < fullTestRun.retryIndex) {
      lastTestRuns.set(fullTestRun.filePath, fullTestRun);
    }
  }

  const {testIdentifierKey} = codeReport;
  const errors: string[] = [];

  for (const fullTestRun of lastTestRuns.values()) {
    if (fullTestRun.status !== TestRunStatus.Passed) {
      continue;
    }

    if (
      skipTestsWithNoSteps &&
      fullTestRun.logEvents.every(({type}) => !(type in LOG_EVENT_STEP_TYPES_MAP))
    ) {
      continue;
    }

    const testInHtmlReportReference = getTestInHtmlReportReference(fullTestRun, testIdentifierKey);
    const test = codeReport.tests[fullTestRun.filePath as string as SourcePath];

    if (test === undefined) {
      errors.push(`The ${testInHtmlReportReference} is absent from the code report.`);

      continue;
    }

    if (
      test.testIdentifier !== undefined &&
      skipTestsWithIdentifiers.includes(test.testIdentifier)
    ) {
      continue;
    }

    errors.push(
      ...getStepComparisonErrors({
        actualLabel: 'test in HTML report',
        actualReference: testInHtmlReportReference,
        actualSteps: getHtmlReportStepsWithReference(fullTestRun),
        expectedLabel: 'test',
        expectedReference: getTestReference(test, testIdentifierKey),
        expectedSteps: getTestStepsWithReference(test),
      }),
    );
  }

  return errors;
};
