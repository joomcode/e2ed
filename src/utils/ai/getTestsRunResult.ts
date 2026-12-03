import {readFileSync} from 'node:fs';

import {getFullTestRunsSummary} from './getFullTestRunsSummary';
import {readHtmlReport} from './readHtmlReport';

import type {LiteReport} from '../../types/internal';

type Options = Readonly<{
  liteReportPath: string | undefined;
  logPath: string | undefined;
  outputPath: string;
  reportPath: string | undefined;
}>;

type Return = Readonly<{lines: readonly string[]; statusCounts: Readonly<Record<string, number>>}>;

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
}: Options): Promise<Return> => {
  const lines: string[] = [];
  const statusCounts: Record<string, number> = {};
  const files = [
    `HTML report: ${reportPath ?? 'absent'}`,
    `lite report: ${liteReportPath ?? 'absent'}`,
    `pack logs: ${logPath ?? 'absent'}`,
    `e2ed output: ${outputPath}`,
  ];

  if (liteReportPath !== undefined) {
    const liteReport = JSON.parse(readFileSync(liteReportPath, 'utf8')) as LiteReport;

    lines.push(`End reason: ${liteReport.endE2edReason}; ${liteReport.summaryPackResults}`);

    for (const error of liteReport.errors) {
      lines.push(`Pack error: ${error}`);
    }
  }

  if (reportPath === undefined) {
    const outputTail = readFileSync(outputPath, 'utf8')
      .trimEnd()
      .split('\n')
      .slice(-outputTailLinesCount);

    lines.push(
      'HTML report was not created; the last lines of e2ed output:',
      ...outputTail.map((line) => `  ${line}`),
      ...files,
    );

    return {lines, statusCounts};
  }

  const {error, fullTestRuns} = await readHtmlReport(reportPath);

  for (const {status} of fullTestRuns) {
    statusCounts[status] = (statusCounts[status] ?? 0) + 1;
  }

  lines.push(getFullTestRunsSummary(fullTestRuns));

  if (error !== undefined) {
    lines.push(`HTML report is read with error: ${error}`);
  }

  lines.push(...files);

  return {lines, statusCounts};
};
