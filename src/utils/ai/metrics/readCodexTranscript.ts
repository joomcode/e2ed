import type {AiModelCall, AiTranscriptData} from '../../../types/internal';

/* eslint-disable @typescript-eslint/naming-convention -- names of fields in the transcript */
type SubagentSource = Readonly<{
  subagent?: Readonly<{thread_spawn?: Readonly<{agent_role?: string | null}>}>;
}>;

type Usage = Readonly<{
  cache_write_input_tokens?: number;
  cached_input_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
}>;
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * Fields of a record of the transcript of Codex.
 */
type TranscriptRecord = Readonly<{
  payload?: Readonly<{model?: string; source?: unknown; type?: string; usage?: Usage}>;
  timestamp?: string;
  type?: string;
}>;

const toolCallTypeRegExp = /_call$/;

const getModelCall = ({payload, timestamp = '', type}: TranscriptRecord): AiModelCall | [] => {
  const usage = type === 'token_usage_record' ? payload?.usage : undefined;

  if (usage === undefined) {
    return [];
  }

  const cacheRead = usage.cached_input_tokens ?? 0;
  const cacheWrite = usage.cache_write_input_tokens ?? 0;

  return {
    model: payload?.model ?? 'unknown',
    time: timestamp,
    tokens: {
      cacheRead,
      cacheWrite,
      // input tokens of Codex include the cached ones
      input: (usage.input_tokens ?? 0) - cacheRead - cacheWrite,
      modelCalls: 1,
      output: usage.output_tokens ?? 0,
    },
  };
};

/**
 * Reads data for metrics from the transcript of an agent of Codex (failed calls of tools are not marked in it).
 * @internal
 */
export const readCodexTranscript = (lines: readonly string[]): AiTranscriptData => {
  const records = lines.map((line) => JSON.parse(line) as TranscriptRecord);
  const times = records.flatMap(({timestamp}) => timestamp ?? []);
  const description = records.find(({type}) => type === 'session_meta');
  const source = description?.payload?.source as SubagentSource | undefined;

  return {
    compactionsCount: records.filter(({type}) => type === 'compacted').length,
    deniedToolCallsCount: 0,
    endedAt: times.at(-1) ?? '',
    failedToolCallsCount: 0,
    modelCalls: records.flatMap(getModelCall),
    role: source?.subagent?.thread_spawn?.agent_role ?? undefined,
    startedAt: times[0] ?? '',
    toolCallsCount: records.filter(
      ({payload, type}) => type === 'response_item' && toolCallTypeRegExp.test(payload?.type ?? ''),
    ).length,
  };
};
