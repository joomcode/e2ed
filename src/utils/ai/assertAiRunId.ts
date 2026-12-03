import {E2edError} from '../error';

import {AI_RUN_ID_REG_EXP} from './constants';

import type {AiRunId} from '../../types/internal';

/**
 * Asserts that value is a valid identifier of AI pipeline run (like `2026-12-03-3f9a1c2e`).
 * @internal
 */
export function assertAiRunId(value: string | undefined): asserts value is AiRunId {
  if (value === undefined || !AI_RUN_ID_REG_EXP.test(value)) {
    throw new E2edError(
      `Invalid AI pipeline run identifier ${JSON.stringify(value)} (expected like "2026-12-03-3f9a1c2e", it is printed by "e2ed-ai start")`,
    );
  }
}
