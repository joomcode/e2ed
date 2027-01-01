import {getEvents} from './getEvents';

import type {AiJournalEvent, AiPhaseVisit, AiTimeMetrics} from '../../../types/internal';

type Interval = Readonly<{endInMs: number; startInMs: number}>;

const phaseBeforeFirst = 'start';
const waitingStatus = 'waitingForAnswer';

const getTimeInMs = ({time}: AiJournalEvent): number => Date.parse(time);

const getLength = (intervals: readonly Interval[]): number =>
  intervals.reduce((sum, {endInMs, startInMs}) => sum + endInMs - startInMs, 0);

/**
 * Get parts of the intervals that are inside the specified one.
 */
const getInside = (
  intervals: readonly Interval[],
  {endInMs, startInMs}: Interval,
): readonly Interval[] =>
  intervals
    .map((interval) => ({
      endInMs: Math.min(interval.endInMs, endInMs),
      startInMs: Math.max(interval.startInMs, startInMs),
    }))
    .filter((interval) => interval.endInMs > interval.startInMs);

/**
 * Get intervals between the events of changes of the field: with the new value of each event, until the next one.
 */
const getValueIntervals = (
  events: readonly AiJournalEvent[],
  field: string,
  endInMs: number,
): readonly (Interval & Readonly<{value: string}>)[] => {
  const changes = getEvents(events, 'stateChanged').filter((event) => event.field === field);

  return changes.map((change, index) => {
    const nextChange = changes[index + 1];

    return {
      endInMs: nextChange === undefined ? endInMs : getTimeInMs(nextChange),
      startInMs: getTimeInMs(change),
      value: String(change.value),
    };
  });
};

/**
 * Get time of AI pipeline run and of its phases by the events of the journal (there is at least one event).
 * A human is waited for, while the status is `waitingForAnswer`; a pause is the time without events before
 * a continuation of the run.
 * @internal
 */
export const getTimeMetrics = (events: readonly AiJournalEvent[]): AiTimeMetrics => {
  const times = events.map(getTimeInMs);
  const startInMs = times[0] ?? 0;
  const endInMs = times.at(-1) ?? startInMs;
  const phases = getValueIntervals(events, 'phase', endInMs);
  const waitings = getValueIntervals(events, 'status', endInMs).filter(
    ({value}) => value === waitingStatus,
  );
  const pauses = events.flatMap((event, index): Interval | [] => {
    const pause = {endInMs: times[index] ?? 0, startInMs: times[index - 1] ?? 0};

    return event.event === 'runContinued' && index > 0 && getInside(waitings, pause).length === 0
      ? pause
      : [];
  });

  const getVisit = (interval: Interval, phase: string): AiPhaseVisit => ({
    endedAt: new Date(interval.endInMs).toISOString(),
    phase,
    startedAt: new Date(interval.startInMs).toISOString(),
    workInMs: getLength([interval]) - getLength(getInside([...waitings, ...pauses], interval)),
  });

  return {
    endedAt: new Date(endInMs).toISOString(),
    pausesInMs: getLength(pauses),
    phases: [
      getVisit({endInMs: phases[0]?.startInMs ?? endInMs, startInMs}, phaseBeforeFirst),
      ...phases.map((interval) => getVisit(interval, interval.value)),
    ],
    startedAt: new Date(startInMs).toISOString(),
    totalInMs: endInMs - startInMs,
    waitingForHumanInMs: getLength(waitings),
    workInMs: endInMs - startInMs - getLength([...waitings, ...pauses]),
  };
};
