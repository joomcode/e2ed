import {CODE_REPORT_PATH} from '../../constants/internal';

import {writeFile} from './writeFile';

import type {CodeReport} from '../../types/internal';

type ParseErrors = CodeReport['invalidFeatures'];

/**
 * Get parse errors with errors converted to strings (because `Error` is not serializable to JSON).
 */
const getSerializableParseErrors = (
  parseErrors: ParseErrors,
): Readonly<Record<string, Readonly<{error: string; source: string}>>> =>
  Object.fromEntries(
    Object.entries(parseErrors).map(([path, {error, source}]) => [
      path,
      {error: String(error), source},
    ]),
  );

/**
 * Replacer for `JSON.stringify` that converts `BigInt` values (not serializable to JSON) to strings like `11n`.
 */
const replacer = (_key: string, value: unknown): unknown =>
  typeof value === 'bigint' ? `${String(value)}n` : value;

/**
 * Writes `CodeReport` to file in temporary directory.
 * @internal
 */
export const writeCodeReport = async (codeReport: CodeReport): Promise<void> => {
  const codeReportJsonString = JSON.stringify(
    {
      ...codeReport,
      invalidFeatures: getSerializableParseErrors(codeReport.invalidFeatures),
      invalidTests: getSerializableParseErrors(codeReport.invalidTests),
    },
    replacer,
  );

  await writeFile(CODE_REPORT_PATH, codeReportJsonString);
};
