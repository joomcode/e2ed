import {getEvents} from './getEvents';

import type {AiJournalEvent, AiQualityMetrics, AiState} from '../../../types/internal';

const waitingStatus = 'waitingForAnswer';

const getCount = (value: unknown): number => (Array.isArray(value) ? value.length : 0);

/**
 * Get signs of problems in the work of AI pipeline run, by its state and the events of the journal.
 * @internal
 */
export const getQualityMetrics = (
  events: readonly AiJournalEvent[],
  state: AiState,
): AiQualityMetrics => ({
  baselineFastLintErrorsCount: getCount(state['baselineFastLintErrors']),
  baselineLintErrorsCount: getCount(state['baselineLintErrors']),
  excludedScenariosCount: getCount(state['excludedScenarios']),
  journalProcessingFailuresCount: getEvents(events, 'journalProcessingFailed').length,
  notCollectedData: [...new Set(getEvents(events, 'dataNotCollected').map(({data}) => data))],
  observationsCount: getCount(state['observations']),
  questionsCount: getEvents(events, 'stateChanged').filter(
    ({field, value}) => field === 'status' && value === waitingStatus,
  ).length,
  rejectedFindingsCount: getCount(state['rejectedFindings']),
});
