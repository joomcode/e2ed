import {join} from 'node:path';

import {UNFINISHED_AI_RUN_STATUSES} from '../constants';
import {readJournalEvents, writeJournalEvent} from '../journal';
import {readAiState} from '../readAiState';

import {readCollectedTranscripts, writeCollectedTranscripts} from './collectedTranscripts';
import {collectSession} from './collectSession';
import {getIsTranscriptsEvent} from './getIsTranscriptsEvent';

import type {
  AiJournalEvent,
  CollectedTranscriptFile,
  TranscriptStart,
} from '../../../types/internal';

const transcriptsDirectoryName = 'transcripts';

/**
 * Returns `true`, if the transcripts should be collected after the new events.
 * The work of the agent after the end of the run is not a part of the run, so it is not collected.
 */
const getIsNeeded = (runDirectory: string, newEvents: readonly AiJournalEvent[]): boolean => {
  if (!newEvents.some(getIsTranscriptsEvent)) {
    return false;
  }

  return (
    UNFINISHED_AI_RUN_STATUSES.includes(readAiState(runDirectory).status) ||
    newEvents.some((event) => event.event === 'stateChanged' && event.field === 'status')
  );
};

/**
 * Collects the transcripts of the agent sessions that work on AI pipeline run to the directory `transcripts` of the run:
 * after the events that end a part of the work, only for the sessions of the new events and only the changed files.
 * Never throws: if a transcript is not collected, this is written to the journal once.
 * @internal
 */
export const collectTranscripts = async (runDirectory: string): Promise<void> => {
  const events = readJournalEvents(runDirectory);

  const reportOnce = (data: string, error: unknown): void => {
    if (!events.some((event) => event.event === 'dataNotCollected' && event.data === data)) {
      writeJournalEvent(runDirectory, {data, error: String(error), event: 'dataNotCollected'});
    }
  };

  try {
    const transcriptsDirectory = join(runDirectory, transcriptsDirectoryName);
    const collectedPath = join(transcriptsDirectory, 'collected.json');
    const collected = readCollectedTranscripts(collectedPath);
    const newEvents = events.slice(collected.eventsCount);

    if (!getIsNeeded(runDirectory, newEvents)) {
      return;
    }

    const files: Record<string, CollectedTranscriptFile> = {...collected.files};
    const starts: Record<string, TranscriptStart> = {...collected.starts};
    const sessionIds = new Set(newEvents.flatMap(({agentSessionId}) => agentSessionId ?? []));

    for (const sessionId of sessionIds) {
      try {
        const session = await collectSession({collected, events, sessionId, transcriptsDirectory});

        Object.assign(files, session.files);
        starts[sessionId] = session.start;
      } catch (error) {
        reportOnce(`${transcriptsDirectoryName}/${sessionId}`, error);
      }
    }

    writeCollectedTranscripts(collectedPath, {eventsCount: events.length, files, starts});

    if (sessionIds.size === 0) {
      reportOnce(
        transcriptsDirectoryName,
        'there is no identifier of the agent session in the environment of the commands',
      );
    }
  } catch (error) {
    reportOnce(transcriptsDirectoryName, error);
  }
};
