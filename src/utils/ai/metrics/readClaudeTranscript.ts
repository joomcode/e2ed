import type {AiModelCall, AiTranscriptData} from '../../../types/internal';

/* eslint-disable @typescript-eslint/naming-convention -- names of fields in the transcript */
type ContentBlock = Readonly<{content?: unknown; is_error?: boolean; type?: string}>;

type Usage = Readonly<{
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
}>;
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * Fields of a record of the transcript of Claude Code.
 */
type TranscriptRecord = Readonly<{
  message?: Readonly<{content?: unknown; id?: string; model?: string; usage?: Usage}>;
  subtype?: string;
  timestamp?: string;
  type?: string;
}>;

/**
 * Starts of results of the calls of tools that were not allowed (by the settings, by the checks or by a human).
 */
const deniedRegExp =
  /^(?:Permission (?:for|to) .*(?:denied|not granted)|The user doesn't want to|Claude requested permissions)/;

const getBlocks = ({message}: TranscriptRecord): readonly ContentBlock[] =>
  Array.isArray(message?.content) ? (message.content as readonly ContentBlock[]) : [];

const getIsDenied = ({content}: ContentBlock): boolean => {
  const text = Array.isArray(content)
    ? (content as readonly Readonly<{text?: string}>[])[0]?.text
    : content;

  return typeof text === 'string' && deniedRegExp.test(text);
};

const getModelCall = ({message, timestamp = '', type}: TranscriptRecord): AiModelCall | [] => {
  const usage = type === 'assistant' ? message?.usage : undefined;

  if (usage === undefined) {
    return [];
  }

  return {
    model: message?.model ?? 'unknown',
    time: timestamp,
    tokens: {
      cacheRead: usage.cache_read_input_tokens ?? 0,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
      input: usage.input_tokens ?? 0,
      modelCalls: 1,
      output: usage.output_tokens ?? 0,
    },
  };
};

/**
 * Reads data for metrics from the transcript of an agent of Claude Code.
 * @internal
 */
export const readClaudeTranscript = (lines: readonly string[]): AiTranscriptData => {
  const records = lines.map((line) => JSON.parse(line) as TranscriptRecord);
  const blocks = records.flatMap(getBlocks);
  const failedResults = blocks.filter((block) => block.is_error === true);
  const times = records.flatMap(({timestamp}) => timestamp ?? []);

  // one answer of the model is written by several records with the same identifier and usage
  const lastRecords = new Map(records.map((record) => [record.message?.id, record]));

  return {
    compactionsCount: records.filter(({subtype}) => subtype === 'compact_boundary').length,
    deniedToolCallsCount: failedResults.filter(getIsDenied).length,
    endedAt: times.at(-1) ?? '',
    failedToolCallsCount: failedResults.length,
    modelCalls: [...lastRecords.values()].flatMap(getModelCall),
    role: undefined,
    startedAt: times[0] ?? '',
    toolCallsCount: blocks.filter(({type}) => type === 'tool_use').length,
  };
};
