import {statSync} from 'node:fs';
import {join} from 'node:path';

import {findTranscript} from '../agent';

import {findTranscriptStart} from './findTranscriptStart';
import {getTranscriptFiles} from './getTranscriptFiles';
import {writeCompressedFile} from './writeCompressedFile';

import type {
  AiJournalEvent,
  CollectedTranscriptFile,
  CollectedTranscripts,
  TranscriptStart,
} from '../../../types/internal';

type Options = Readonly<{
  collected: CollectedTranscripts;
  events: readonly AiJournalEvent[];
  sessionId: string;
  /**
   * Directory with the transcripts of the run.
   */
  transcriptsDirectory: string;
}>;

type Return = Readonly<{
  files: Readonly<Record<string, CollectedTranscriptFile>>;
  start: TranscriptStart;
}>;

/**
 * Collects the transcript of one agent session to its directory in the run (only the files changed since the last time);
 * returns the start of the work on the run in the transcript and the data about the collected files.
 * @internal
 */
export const collectSession = async ({
  collected,
  events,
  sessionId,
  transcriptsDirectory,
}: Options): Promise<Return> => {
  const transcript = findTranscript(sessionId);
  const firstEvent = events.find(({agentSessionId}) => agentSessionId === sessionId);

  if (transcript === undefined || firstEvent === undefined) {
    throw new Error(`there is no transcript of the agent session ${sessionId}`);
  }

  const start =
    collected.starts[sessionId] ??
    (await findTranscriptStart({...transcript, firstEventTime: firstEvent.time}));
  const files: Record<string, CollectedTranscriptFile> = {};

  for (const {path, startOffset, target} of getTranscriptFiles({path: transcript.path, start})) {
    const {mtimeMs: modifiedTimeInMs, size} = statSync(path);
    const targetInRun = `${sessionId}/${target}`;
    const previousFile = collected.files[targetInRun];

    if (
      previousFile?.modifiedTimeInMs !== modifiedTimeInMs ||
      previousFile.size !== size ||
      previousFile.path !== path
    ) {
      await writeCompressedFile({
        size,
        sourcePath: path,
        startOffset,
        targetPath: join(transcriptsDirectory, targetInRun),
      });
    }

    files[targetInRun] = {modifiedTimeInMs, path, size};
  }

  return {files, start};
};
