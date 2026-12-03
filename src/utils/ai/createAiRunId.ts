import {randomBytes} from 'node:crypto';

import type {AiRunId} from '../../types/internal';

const randomBytesCount = 4;

/**
 * Creates identifier of AI pipeline run like `2026-12-03-3f9a1c2e`
 * (start date in UTC and 8 random hex digits).
 * @internal
 */
export const createAiRunId = (): AiRunId => {
  const date = new Date().toISOString().slice(0, 'YYYY-MM-DD'.length);

  return `${date}-${randomBytes(randomBytesCount).toString('hex')}` as AiRunId;
};
