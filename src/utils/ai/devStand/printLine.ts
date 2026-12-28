import {addJournalEvent} from '../journal';

import {DEV_STAND_PREFIX} from './constants';

import type {DevStandState} from '../../../types/internal';

/**
 * Prints line of the dev stand to the output (to stderr, if it is an error) and adds it to the journal of the run.
 * @internal
 */
export const printLine = (
  {runDirectory}: Pick<DevStandState, 'runDirectory'>,
  text: string,
  isError = false,
): void => {
  (isError ? process.stderr : process.stdout).write(`${DEV_STAND_PREFIX} ${text}\n`);
  addJournalEvent(runDirectory, {event: 'devStandLine', isError, text});
};
