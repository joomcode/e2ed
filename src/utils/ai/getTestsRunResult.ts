import {readFileSync} from 'node:fs';

import {getFullTestRunsSummary} from './getFullTestRunsSummary';
import {getPackProblemsLines} from './getPackProblemsLines';
import {getTestResults} from './getTestResults';
import {readHtmlReport} from './readHtmlReport';

import type {AiTestResult, LiteReport} from '../../types/internal';

type Options = Readonly<{
  liteReportPath: string | undefined;
  logPath: string | undefined;
  outputPath: string;
  reportPath: string | undefined;
  screenshotPaths: readonly string[];
  testOutputsDirectory: string | undefined;
  testOutputsFilePaths: readonly string[];
}>;

type Return = Readonly<{
  /**
   * Time of the start of the first test (absent, if there were no tests).
   */
  firstTestStartTimeInMs: number | undefined;
  lines: readonly string[];
  statusCounts: Readonly<Record<string, number>>;
  /**
   * The same lines without the paths of the files.
   */
  summary: readonly string[];
  tests: readonly AiTestResult[];
}>;

const outputTailLinesCount = 30;

/**
 * Get result of tests run of AI pipeline (summary lines and counts of test runs by status)
 * from its HTML report, lite report and output of e2ed.
 * @internal
 */
export const getTestsRunResult = async ({
  liteReportPath,
  logPath,
  outputPath,
  reportPath,
  screenshotPaths,
  testOutputsDirectory,
  testOutputsFilePaths,
}: Options): Promise<Return> => {
  const lines: string[] = [];
  const statusCounts: Record<string, number> = {};
  const files = [
    `HTML report: ${reportPath ?? 'absent'}`,
    `lite report: ${liteReportPath ?? 'absent'}`,
    `pack logs: ${logPath ?? 'absent'}`,
    `e2ed output: ${outputPath}`,
    `screenshots (on test errors and taken by tests): ${screenshotPaths.length === 0 ? 'absent' : ''}`,
    ...screenshotPaths.map((path) => `  ${path}`),
    `Playwright outputs of tests (trace.zip, error-context.md of failed tests): ${testOutputsDirectory ?? 'absent'}`,
    ...testOutputsFilePaths.map((path) => `  ${path}`),
  ];

  if (liteReportPath !== undefined) {
    const liteReport = JSON.parse(readFileSync(liteReportPath, 'utf8')) as LiteReport;

    lines.push(`End reason: ${liteReport.endE2edReason}; ${liteReport.summaryPackResults}`);

    lines.push(...getPackProblemsLines(liteReport));
  }

  if (reportPath === undefined) {
    const outputTail = readFileSync(outputPath, 'utf8')
      .trimEnd()
      .split('\n')
      .slice(-outputTailLinesCount);

    lines.push(
      'HTML report was not created; the last lines of e2ed output:',
      ...outputTail.map((line) => `  ${line}`),
    );

    return {
      firstTestStartTimeInMs: undefined,
      lines: [...lines, ...files],
      statusCounts,
      summary: lines,
      tests: [],
    };
  }

  const {error, fullTestRuns} = await readHtmlReport(reportPath);

  for (const {status} of fullTestRuns) {
    statusCounts[status] = (statusCounts[status] ?? 0) + 1;
  }

  lines.push(getFullTestRunsSummary(fullTestRuns));

  if (error !== undefined) {
    lines.push(`HTML report is read with error: ${error}`);
  }

  const startTimesInMs = fullTestRuns.map(({startTimeInMs}) => startTimeInMs);

  return {
    firstTestStartTimeInMs: startTimesInMs.length === 0 ? undefined : Math.min(...startTimesInMs),
    lines: [...lines, ...files],
    statusCounts,
    summary: lines,
    tests: getTestResults(fullTestRuns),
  };
};
