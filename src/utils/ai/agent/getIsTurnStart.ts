import type {TranscriptRecord} from '../../../types/internal';

const getHasToolResult = (content: unknown): boolean =>
  Array.isArray(content) &&
  content.some((block: Readonly<{type?: string}>) => block.type === 'tool_result');

/**
 * Text that is in each record of the transcript for which `getIsTurnStart` may return `true`
 * (so the other records should not be parsed).
 * @internal
 */
export const TURN_START_TEXTS = {claude: '"type":"user"', codex: '"task_started"'} as const;

/**
 * Returns `true`, if a turn of the agent begins with this record of the transcript: in Claude Code it is a message
 * of a human (not a result of a tool, a notification, a text added by the program or a summary of a compaction),
 * in Codex it is the event `task_started`.
 * @internal
 */
export const getIsTurnStart = (
  {isCompactSummary, isMeta, message, origin, payload, type}: TranscriptRecord,
  isCodex: boolean,
): boolean => {
  if (isCodex) {
    return type === 'event_msg' && payload?.type === 'task_started';
  }

  return (
    type === 'user' &&
    isMeta !== true &&
    isCompactSummary !== true &&
    (origin?.kind ?? 'human') === 'human' &&
    !getHasToolResult(message?.content)
  );
};
