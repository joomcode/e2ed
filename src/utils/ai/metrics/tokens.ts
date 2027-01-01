import type {AiTokens} from '../../../types/internal';

const noTokens: AiTokens = {
  cacheRead: 0,
  cacheWrite: 0,
  input: 0,
  modelCalls: 0,
  output: 0,
};

/**
 * Get sum of tokens.
 * @internal
 */
export const getSumOfTokens = (list: readonly AiTokens[]): AiTokens =>
  list.reduce(
    (sum, tokens) => ({
      cacheRead: sum.cacheRead + tokens.cacheRead,
      cacheWrite: sum.cacheWrite + tokens.cacheWrite,
      input: sum.input + tokens.input,
      modelCalls: sum.modelCalls + tokens.modelCalls,
      output: sum.output + tokens.output,
    }),
    noTokens,
  );
