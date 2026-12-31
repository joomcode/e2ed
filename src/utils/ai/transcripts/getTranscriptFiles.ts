import {existsSync, readdirSync, statSync} from 'node:fs';
import {basename, dirname, join} from 'node:path';

import type {TranscriptFile, TranscriptStart} from '../../../types/internal';

type Options = Readonly<{
  /**
   * Transcript of the agent session.
   */
  path: string;
  start: TranscriptStart;
}>;

/**
 * Files of the subagents: transcripts (`agent-<id>.jsonl`) and descriptions (`agent-<id>.meta.json`).
 */
const subagentFileRegExp = /^agent-.+\.(?:jsonl|meta\.json)$/;

const anyFileRegExp = /./;

/**
 * Get files of the transcript of the agent session to collect: the main transcript from the start and, in Claude Code,
 * the files written after the start: the transcripts of the subagents and big results of tools
 * (in Codex, each subagent is a separate session). Targets are relative to the directory of the session in the run.
 * @internal
 */
export const getTranscriptFiles = ({path, start}: Options): readonly TranscriptFile[] => {
  const sessionDirectory = join(dirname(path), basename(path, '.jsonl'));
  const startTimeInMs = start.time === undefined ? 0 : Date.parse(start.time);
  const files: TranscriptFile[] = [{path, startOffset: start.offset, target: 'main.jsonl.gz'}];

  for (const [name, fileRegExp] of [
    ['subagents', subagentFileRegExp],
    ['tool-results', anyFileRegExp],
  ] as const) {
    const directory = join(sessionDirectory, name);

    if (!existsSync(directory)) {
      continue;
    }

    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const filePath = join(directory, entry.name);

      if (
        entry.isFile() &&
        fileRegExp.test(entry.name) &&
        statSync(filePath).mtimeMs >= startTimeInMs
      ) {
        files.push({path: filePath, startOffset: 0, target: `${name}/${entry.name}.gz`});
      }
    }
  }

  return files;
};
