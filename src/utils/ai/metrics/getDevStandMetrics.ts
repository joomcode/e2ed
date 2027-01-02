import {getEvents} from './getEvents';

import type {AiDevStandMetrics, AiJournalEvent} from '../../../types/internal';

/**
 * Get metrics of the dev stand of AI pipeline run by its lines (see the document `dev-stand`) in the journal.
 * @internal
 */
export const getDevStandMetrics = (events: readonly AiJournalEvent[]): AiDevStandMetrics => {
  const lines = getEvents(events, 'devStandLine');
  const timesToReadyInMs: number[] = [];
  let startTimeInMs: number | undefined;

  const getCount = (regExp: RegExp): number => lines.filter(({text}) => regExp.test(text)).length;

  for (const {text, time} of lines) {
    if (text.startsWith('starting: ')) {
      startTimeInMs = Date.parse(time);
    }

    if (text.startsWith('ready: ') && startTimeInMs !== undefined) {
      timesToReadyInMs.push(Date.parse(time) - startTimeInMs);
    }
  }

  return {
    failedAttemptsCount: getCount(/^attempt \d+ failed: /),
    repairsCount: getCount(/^repair: /),
    startsCount: getCount(/^starting: /),
    timesToReadyInMs,
    unexpectedExitsCount: getCount(/^exited unexpectedly: /),
    usedOtherDevStand: getCount(/^already running: .*, the dev stand of run /) > 0,
  };
};
