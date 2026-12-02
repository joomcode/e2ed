import {readFile} from 'node:fs/promises';

import {CODE_REPORT_PATH, READ_FILE_OPTIONS} from '../../constants/internal';

import type {CodeReport} from '../../types/internal';

type ParseErrors = CodeReport['invalidFeatures'];

type SerializedParseErrors = Readonly<Record<string, Readonly<{error: string; source: string}>>>;

/**
 * Get parse errors with errors restored from strings (they were written as strings by `writeCodeReport`).
 */
const getParseErrors = (serializedParseErrors: SerializedParseErrors): ParseErrors =>
  Object.fromEntries(
    Object.entries(serializedParseErrors).map(([path, {error, source}]) => [
      path,
      {error: new Error(error), source},
    ]),
  ) as ParseErrors;

/**
 * Reads `CodeReport` from temporary directory.
 * @internal
 */
export const readCodeReport = async (): Promise<CodeReport> => {
  const codeReportJsonString = await readFile(CODE_REPORT_PATH, READ_FILE_OPTIONS);
  const codeReport = JSON.parse(codeReportJsonString) as Omit<
    CodeReport,
    'invalidFeatures' | 'invalidTests'
  > &
    Readonly<{invalidFeatures: SerializedParseErrors; invalidTests: SerializedParseErrors}>;

  return {
    ...codeReport,
    invalidFeatures: getParseErrors(codeReport.invalidFeatures),
    invalidTests: getParseErrors(codeReport.invalidTests),
  };
};
