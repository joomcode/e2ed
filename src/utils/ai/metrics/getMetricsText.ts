import {formatDuration} from './format';
import {getAgentsText} from './getAgentsText';
import {getPhasesTable} from './getPhasesTable';
import {getTestsRunsText} from './getTestsRunsText';
import {
  getChangesText,
  getDevStandText,
  getPagesText,
  getQualityText,
  getScriptsText,
  getTestsText,
} from './sections';

import type {AiRunMetrics} from '../../../types/internal';

/**
 * Get text of the section, if it is calculated.
 */
const getSectionText = <Section>(
  title: string,
  section: Section | undefined,
  getText: (section: Section) => string,
): readonly string[] => [
  '',
  `## ${title}`,
  '',
  section === undefined ? 'Not calculated.' : getText(section) || 'None.',
];

/**
 * Get text of `metrics.md`: the main metrics of AI pipeline run in short tables (all of them are in `metrics.json`).
 * @internal
 */
export const getMetricsText = (metrics: AiRunMetrics): string => {
  const {run, time} = metrics;

  return [
    `# Metrics of the pipeline run ${run.aiRunId}`,
    '',
    `- Spec: ${run.specPath}`,
    `- Status: ${run.status}${run.isEnded ? '' : ' (the run is not ended, the metrics are not final)'}`,
    `- e2ed ${run.e2edVersion}, Playwright ${run.playwrightVersion}`,
    `- Started: ${time.startedAt}, starts: ${run.startsCount}`,
    `- Time: ${formatDuration(time.totalInMs)} (work ${formatDuration(time.workInMs)}, waiting for a human ${formatDuration(time.waitingForHumanInMs)}, pauses ${formatDuration(time.pausesInMs)})`,
    ...getSectionText('Phases', metrics, getPhasesTable),
    ...getSectionText('Tests runs', metrics.testsRuns, getTestsRunsText),
    ...getSectionText('Tests', metrics.tests, getTestsText),
    ...getSectionText('Pages', metrics.pages, getPagesText),
    ...getSectionText('Dev stand', metrics.devStand, getDevStandText),
    ...getSectionText('Project scripts', metrics.commands, getScriptsText),
    ...getSectionText('Code', metrics.changes, getChangesText),
    ...getSectionText('Agents', metrics.agents, getAgentsText),
    ...getSectionText('Quality', metrics.quality, getQualityText),
    '',
  ].join('\n');
};
