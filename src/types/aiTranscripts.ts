/**
 * File of the transcript of an agent session in the directory of AI pipeline run
 * (its source at the moment when it was collected).
 * @internal
 */
export type CollectedTranscriptFile = Readonly<{
  modifiedTimeInMs: number;
  path: string;
  size: number;
}>;

/**
 * Data about the collected transcripts of AI pipeline run (`transcripts/collected.json` in the directory of the run).
 * @internal
 */
export type CollectedTranscripts = Readonly<{
  /**
   * Number of events of the journal, after which the transcripts were collected.
   */
  eventsCount: number;
  /**
   * Collected files by their paths in the directory of transcripts.
   */
  files: Readonly<Record<string, CollectedTranscriptFile>>;
  /**
   * Starts of the work on the run in the transcripts by identifiers of the agent sessions.
   */
  starts: Readonly<Record<string, TranscriptStart>>;
}>;

/**
 * File of the transcript of an agent session to collect.
 * @internal
 */
export type TranscriptFile = Readonly<{
  path: string;
  /**
   * Offset in bytes, from which the file is collected.
   */
  startOffset: number;
  /**
   * Path of the compressed file, relative to the directory of the session in the run.
   */
  target: string;
}>;

/**
 * Fields of a record of the transcript (of Claude Code or Codex) by which the start of a turn is found.
 * @internal
 */
export type TranscriptRecord = Readonly<{
  isCompactSummary?: boolean;
  isMeta?: boolean;
  message?: Readonly<{content?: unknown}>;
  origin?: Readonly<{kind?: string}> | null;
  payload?: Readonly<{type?: string}>;
  timestamp?: string;
  type?: string;
}>;

/**
 * Start of the work on AI pipeline run in the transcript of an agent session.
 * @internal
 */
export type TranscriptStart = Readonly<{
  /**
   * Offset of the first record in bytes.
   */
  offset: number;
  /**
   * Time of the first record (ISO, UTC), if the start is found.
   */
  time: string | undefined;
}>;
