import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {UNFINISHED_AI_RUN_STATUSES} from '../constants';
import {readJournalEvents, writeDataNotCollectedOnce} from '../journal';
import {readAiState} from '../readAiState';

import {METRICS_TEXT_FILE_NAME} from './constants';
import {getAgentsMetrics} from './getAgentsMetrics';
import {getChangesMetrics} from './getChangesMetrics';
import {getCommandsMetrics} from './getCommandsMetrics';
import {getDevStandMetrics} from './getDevStandMetrics';
import {getEventsOfRun} from './getEventsOfRun';
import {getMetricsText} from './getMetricsText';
import {getPagesMetrics} from './getPagesMetrics';
import {getQualityMetrics} from './getQualityMetrics';
import {getTestsMetrics} from './getTestsMetrics';
import {getTestsRunsMetrics} from './getTestsRunsMetrics';
import {getTimeMetrics} from './getTimeMetrics';

import type {AiRunMetrics} from '../../../types/internal';

/**
 * Calculates all metrics of AI pipeline run; `calculate` returns `undefined` for a section with an error.
 */
const getMetrics = (
  runDirectory: string,
  calculate: <Section>(name: string, getSection: () => Section) => Section | undefined,
): AiRunMetrics => {
  const state = readAiState(runDirectory);
  const {aiRunId, e2edVersion, playwrightVersion, specPath, status} = state;
  const events = getEventsOfRun(readJournalEvents(runDirectory));
  const time = getTimeMetrics(events);

  /* eslint-disable sort-keys -- the order in the file is from the general to the details */
  return {
    run: {
      aiRunId,
      specPath,
      status,
      isEnded: !UNFINISHED_AI_RUN_STATUSES.includes(status),
      e2edVersion,
      playwrightVersion,
      startsCount: events.filter(({event}) => event === 'runContinued' || event === 'runStarted')
        .length,
      metricsTime: new Date().toISOString(),
    },
    time,
    testsRuns: calculate('testsRuns', () => getTestsRunsMetrics(events, state)),
    tests: calculate('tests', () => getTestsMetrics(events, state)),
    pages: calculate('pages', () => getPagesMetrics(events)),
    devStand: calculate('devStand', () => getDevStandMetrics(events)),
    commands: calculate('commands', () => getCommandsMetrics(events)),
    changes: calculate('changes', () => getChangesMetrics(runDirectory)),
    quality: calculate('quality', () => getQualityMetrics(events, state)),
    agents: calculate('agents', () => getAgentsMetrics(runDirectory, time.phases)),
  };
  /* eslint-enable sort-keys */
};

/**
 * Calculates metrics of AI pipeline run from its journal and the collected transcripts, and writes them
 * to `metrics.json` (all metrics) and `metrics.md` (the main ones in short tables) in the directory of the run.
 * Never throws: if something is not calculated, this is written to the journal once.
 * @internal
 */
export const writeMetrics = (runDirectory: string): void => {
  try {
    const metrics = getMetrics(runDirectory, (name, getSection) => {
      try {
        return getSection();
      } catch (error) {
        writeDataNotCollectedOnce(runDirectory, `metrics.json: ${name}`, error);

        return undefined;
      }
    });

    writeFileSync(join(runDirectory, 'metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
    writeFileSync(join(runDirectory, METRICS_TEXT_FILE_NAME), getMetricsText(metrics));
  } catch (error) {
    writeDataNotCollectedOnce(runDirectory, 'metrics.json', error);
  }
};
