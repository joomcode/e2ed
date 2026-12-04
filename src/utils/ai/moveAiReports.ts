import {copyFileSync, existsSync, renameSync, rmSync} from 'node:fs';
import {join} from 'node:path';

// eslint-disable-next-line import/no-internal-modules, import/no-restricted-paths -- utils/ai loads only leaf modules (startup speed of e2ed-ai)
import {AI_LITE_REPORT_FILE_NAME, AI_LOG_FILE_NAME, AI_REPORT_FILE_NAME} from '../../constants/ai';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';
import {moveAiScreenshots} from './moveAiScreenshots';
import {moveAiTestOutputs} from './moveAiTestOutputs';

type Return = Readonly<{
  liteReportPath: string | undefined;
  logPath: string | undefined;
  reportPath: string | undefined;
  screenshotPaths: readonly string[];
  testOutputsDirectory: string | undefined;
  testOutputsFilePaths: readonly string[];
}>;

/**
 * Moves file, if it exists; returns new path of file or `undefined`, if there is no such file.
 */
const moveFile = (sourcePath: string, targetPath: string): string | undefined => {
  if (!existsSync(sourcePath)) {
    return undefined;
  }

  try {
    renameSync(sourcePath, targetPath);
  } catch {
    copyFileSync(sourcePath, targetPath);
    rmSync(sourcePath);
  }

  return targetPath;
};

/**
 * Moves reports and log of the pack `autotests/packs/ai.ts`, screenshots and Playwright outputs of tests
 * of tests run (started at `startedAt`) to the directory of tests run of AI pipeline.
 * @internal
 */
export const moveAiReports = (
  projectDirectory: string,
  testsRunDirectory: string,
  startedAt: Date,
): Return => {
  const reportsDirectory = join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'reports');

  return {
    ...moveAiTestOutputs(projectDirectory, testsRunDirectory, startedAt),
    liteReportPath: moveFile(
      join(reportsDirectory, AI_LITE_REPORT_FILE_NAME),
      join(testsRunDirectory, 'lite-report.json'),
    ),
    logPath: moveFile(
      join(reportsDirectory, AI_LOG_FILE_NAME),
      join(testsRunDirectory, 'pack-logs.log'),
    ),
    reportPath: moveFile(
      join(reportsDirectory, AI_REPORT_FILE_NAME),
      join(testsRunDirectory, 'report.html'),
    ),
    screenshotPaths: moveAiScreenshots(projectDirectory, testsRunDirectory, startedAt),
  };
};
