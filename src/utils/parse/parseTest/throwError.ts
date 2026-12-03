import {getLineColumnByIndex} from './getLineColumnByIndex';
import {ParseTestError} from './ParseTestError';

import type {LineColumn, ParseTestContext} from '../../../types/internal';

const defaultStatementLength = 400;

/**
 * Throw `ParseTestError`.
 * @internal
 */
// eslint-disable-next-line @typescript-eslint/max-params
export function throwError(
  context: ParseTestContext,
  message: string,
  start: number,
  end: number = start + defaultStatementLength,
): never {
  const lineColumn = getLineColumnByIndex(context, start);

  const error = new ParseTestError(message);

  Object.assign<ParseTestError, LineColumn>(error, lineColumn);

  error.source = context.source.slice(start, end);

  throw error;
}
