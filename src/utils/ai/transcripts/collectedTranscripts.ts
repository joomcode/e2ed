import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';

import type {CollectedTranscripts} from '../../../types/internal';

/**
 * Reads the data about the transcripts that are already collected.
 * @internal
 */
export const readCollectedTranscripts = (path: string): CollectedTranscripts => {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as CollectedTranscripts;
  } catch {
    return {eventsCount: 0, files: {}, starts: {}};
  }
};

/**
 * Writes the data about the collected transcripts (atomically, through temporary file).
 * @internal
 */
export const writeCollectedTranscripts = (path: string, collected: CollectedTranscripts): void => {
  const temporaryPath = `${path}.tmp`;

  mkdirSync(dirname(path), {recursive: true});
  writeFileSync(temporaryPath, `${JSON.stringify(collected, null, 2)}\n`);
  renameSync(temporaryPath, path);
};
