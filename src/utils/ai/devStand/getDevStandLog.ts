import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {stripVTControlCharacters} from 'node:util';

import {getAiRunDirectory} from '../getAiRunDirectory';
import {getProjectDirectory} from '../getProjectDirectory';
import {readJournalEvents} from '../journal';

import {DEV_STAND_PREFIX, SERVER_START_TEXT} from './constants';
import {readDevStandInfo} from './devStandInfo';

import type {AiJournalEvent, DevStandLogLine} from '../../../types/internal';

type Interval = Readonly<{end: string | undefined; start: string}>;

/**
 * Line of the server in the log: the time and the text (output of the commands of repair has no time).
 */
const serverLineRegExp = /^(\d{4}-\d{2}-\d{2}T[\d:.]+Z) (.*)$/;

/**
 * Get intervals of time of tests runs by the events of the journal.
 * A run without the event about its end (it was killed) lasts until the start of the next one.
 */
const getTestsRuns = (events: readonly AiJournalEvent[]): readonly Interval[] =>
  events.flatMap((start, index): Interval | [] => {
    if (start.event !== 'testsRunStarted') {
      return [];
    }

    const end = events
      .slice(index + 1)
      .find(
        (event) =>
          event.event === 'testsRunStarted' ||
          (event.event === 'testsRunEnded' && event.number === start.number),
      );

    return {end: end?.time, start: start.time};
  });

/**
 * Get output of the server of the dev stand that AI pipeline run uses (its own one or the one of another run),
 * line by line, since the start of the run. Returns an empty array, if the run has no dev stand.
 * For scripts of the project, run from any directory inside it: the format of these lines depends
 * on the framework of the application, so e2ed does not know it.
 */
export const getDevStandLog = (aiRunId: string): readonly DevStandLogLine[] => {
  const projectDirectory = getProjectDirectory(process.cwd());
  const runDirectory = getAiRunDirectory(projectDirectory, aiRunId);
  const info = readDevStandInfo(runDirectory);
  const logPath = info === undefined ? undefined : join(projectDirectory, info.logPath);

  if (logPath === undefined || !existsSync(logPath)) {
    return [];
  }

  const events = readJournalEvents(runDirectory);
  const runStart = events[0]?.time ?? '';
  const testsRuns = getTestsRuns(events);
  const lines: DevStandLogLine[] = [];
  let serverStart = 0;

  for (const line of readFileSync(logPath, 'utf8').split('\n')) {
    if (line.startsWith(DEV_STAND_PREFIX)) {
      serverStart += line.includes(SERVER_START_TEXT) ? 1 : 0;

      continue;
    }

    const [, time, text] = serverLineRegExp.exec(line.trimEnd()) ?? [];

    if (time !== undefined && text !== undefined && time >= runStart) {
      lines.push({
        isInTestsRun: testsRuns.some(
          ({end, start}) => time >= start && (end === undefined || time <= end),
        ),
        serverStart,
        text: stripVTControlCharacters(text),
        time,
      });
    }
  }

  return lines;
};
