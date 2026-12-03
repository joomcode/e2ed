import type {FullTestRun, TestMetaPlaceholder} from '../../../types/internal';

/**
 * Get reference to test run in HTML report for errors.
 */
export const getTestInHtmlReportReference = <TestMeta = TestMetaPlaceholder>(
  fullTestRun: FullTestRun<TestMeta>,
  testIdentifierKey: string,
): string => {
  const {filePath, name, options, retryIndex} = fullTestRun;
  const testIdentifier: unknown = (options.meta as Readonly<Record<string, unknown>> | undefined)?.[
    testIdentifierKey
  ];

  // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
  const maybeTestIdentifier = testIdentifier
    ? // eslint-disable-next-line @typescript-eslint/no-base-to-string
      ` (${testIdentifierKey}=${String(testIdentifier)})`
    : '';

  return `test "${name}"${maybeTestIdentifier} in ${filePath} (retry ${retryIndex}) in HTML report`;
};
