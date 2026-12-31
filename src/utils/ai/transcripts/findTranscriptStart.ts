import {getIsTurnStart, TURN_START_TEXTS} from '../agent';

import {readLines} from './readLines';

import type {TranscriptRecord, TranscriptStart} from '../../../types/internal';

type Options = Readonly<{
  /**
   * Time of the first event of the journal from this session (ISO, UTC).
   */
  firstEventTime: string;
  isCodex: boolean;
  path: string;
}>;

/**
 * Finds the start of the work on AI pipeline run in the transcript of the agent session: the start of the turn
 * (in Claude Code, the message of a human), in which the first event of the journal was written.
 * If it is the first turn of the session, or there is no such turn, the start is the start of the file.
 * @internal
 */
export const findTranscriptStart = async ({
  firstEventTime,
  isCodex,
  path,
}: Options): Promise<TranscriptStart> => {
  const turnStartText = isCodex ? TURN_START_TEXTS.codex : TURN_START_TEXTS.claude;
  let start: TranscriptStart | undefined;

  for await (const {offset, text} of readLines(path)) {
    if (!text.includes(turnStartText)) {
      continue;
    }

    const record = JSON.parse(String(text)) as TranscriptRecord;

    if (record.timestamp !== undefined && record.timestamp > firstEventTime) {
      break;
    }

    if (getIsTurnStart(record, isCodex)) {
      // the records before the first turn are the description of the session
      start = {offset: start === undefined ? 0 : offset, time: record.timestamp};
    }
  }

  return start ?? {offset: 0, time: undefined};
};
