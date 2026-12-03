import {createReadStream, existsSync} from 'node:fs';

import {E2edError} from '../error';
import {readJsonDataFromHtmlReport} from '../parse';

import type {ApiStatistics, FullTestRun, TestMetaPlaceholder} from '../../types/internal';

type Return<TestMeta> = Readonly<{
  apiStatistics: ApiStatistics | undefined;
  error: string | undefined;
  fullTestRuns: readonly FullTestRun<TestMeta>[];
}>;

const urlRegExp = /^https?:\/\//;

/**
 * Opens HTML report (by file path or by URL) as a stream.
 */
const openSource = async (source: string): Promise<AsyncIterable<Uint8Array>> => {
  if (urlRegExp.test(source)) {
    const response = await fetch(source);

    if (!response.ok || response.body === null) {
      throw new E2edError(`Cannot read HTML report from "${source}": status ${response.status}`);
    }

    return response.body;
  }

  if (!existsSync(source)) {
    throw new E2edError(`HTML report file "${source}" does not exist`);
  }

  return createReadStream(source);
};

/**
 * Reads data of HTML report of e2ed (by file path or by URL): all test runs and API statistics.
 * If the report is truncated, returns all data read before the truncation and the error about it.
 */
export const readHtmlReport = async <TestMeta = TestMetaPlaceholder>(
  source: string,
): Promise<Return<TestMeta>> => {
  const fullTestRuns: FullTestRun<TestMeta>[] = [];
  let apiStatistics: ApiStatistics | undefined;
  let error: string | undefined;

  const stream = await openSource(source);

  try {
    for await (const jsonData of readJsonDataFromHtmlReport(stream)) {
      if (Array.isArray(jsonData)) {
        fullTestRuns.push(...(jsonData as readonly FullTestRun<TestMeta>[]));
      } else if ('apiStatistics' in jsonData) {
        ({apiStatistics} = jsonData);
      }
    }
  } catch (caughtError) {
    error = caughtError instanceof Error ? caughtError.message : String(caughtError);
  }

  return {apiStatistics, error, fullTestRuns};
};
