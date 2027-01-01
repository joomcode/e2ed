import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {getAiRunDirectory} from '../getAiRunDirectory';
import {getProjectDirectory} from '../getProjectDirectory';

import {METRICS_TEXT_FILE_NAME} from './constants';

type Options = Readonly<{
  aiRunId: string;
  /**
   * Text of the section (markdown), without its title; headers inside it are of level 3 and deeper.
   */
  text: string;
  /**
   * Title of the section, different from the titles of the sections of e2ed.
   */
  title: string;
}>;

const sectionStart = '## ';

/**
 * Writes the own section of the project to `metrics.md` of AI pipeline run: adds it to the end of the file,
 * or replaces the section with the same title. For the project script `processJournal.mjs`, which is run many times
 * (e2ed writes the file anew before it, without the sections of the project).
 */
export const setMetricsSection = ({aiRunId, text, title}: Options): void => {
  const runDirectory = getAiRunDirectory(getProjectDirectory(process.cwd()), aiRunId);
  const metricsPath = join(runDirectory, METRICS_TEXT_FILE_NAME);
  const previousText = existsSync(metricsPath) ? readFileSync(metricsPath, 'utf8') : '';
  const lines = previousText.trimEnd().split('\n');
  const foundIndex = lines.indexOf(`${sectionStart}${title}`);
  const startIndex = foundIndex === -1 ? lines.length : foundIndex;
  const nextIndex = lines.findIndex(
    (line, index) => index > startIndex && line.startsWith(sectionStart),
  );

  const newText = [
    lines.slice(0, startIndex).join('\n').trimEnd(),
    `${sectionStart}${title}\n\n${text.trim()}`,
    nextIndex === -1 ? '' : lines.slice(nextIndex).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  // the file is not touched without need: the project may send only the changed files
  if (`${newText}\n` !== previousText) {
    writeFileSync(metricsPath, `${newText}\n`);
  }
};
