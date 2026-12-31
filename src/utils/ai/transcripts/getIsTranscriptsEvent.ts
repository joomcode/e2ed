import type {AiJournalEvent} from '../../../types/internal';

const devStandEndRegExp = /^(?:exited unexpectedly|stopping): /;
const eventsOfWorkParts: readonly string[] = [
  'runContinued',
  'runStarted',
  'testsRunEnded',
] satisfies readonly AiJournalEvent['event'][];

const fieldsOfWorkParts: readonly string[] = ['phase', 'status'];

/**
 * Returns `true`, if a part of the work of AI pipeline run has ended with this event, so the transcripts of the agent
 * should be collected: the start of the run, a change of the phase or of the status, the end of a tests run
 * and the end of the dev stand (it stops also when the session of the agent is closed).
 * @internal
 */
export const getIsTranscriptsEvent = (event: AiJournalEvent): boolean =>
  eventsOfWorkParts.includes(event.event) ||
  (event.event === 'devStandLine' && devStandEndRegExp.test(event.text)) ||
  (event.event === 'stateChanged' && fieldsOfWorkParts.includes(event.field));
