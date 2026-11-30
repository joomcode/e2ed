/* eslint-disable no-console */

import {type EndE2edReason, IS_EXPLORE} from '../../constants/internal';

import {generalLog} from '../generalLog';
import {playwrightSubprocess, testsSubprocess} from '../tests';

import {endE2edReason, setEndE2edReason} from './endReason';

/**
 * Ends e2ed run by end e2ed reason (kill tests subprocess and exit).
 * @internal
 */
export const endE2ed = (definedEndE2edReason: EndE2edReason): void => {
  if (endE2edReason !== undefined) {
    const message = `Tried to end e2ed with reason "${definedEndE2edReason}", but it is already ended with reason "${endE2edReason}"`;

    try {
      generalLog(message);
    } catch {
      console.log(message);
    }

    return;
  }

  const message = `End e2ed with reason "${definedEndE2edReason}"`;

  try {
    generalLog(message);
  } catch {
    console.log(message);
  }

  setEndE2edReason(definedEndE2edReason);

  if (testsSubprocess?.killed === false) {
    console.log(`Kill tests subprocess (reason: ${definedEndE2edReason})`);

    testsSubprocess.kill();
  }

  if (
    playwrightSubprocess !== undefined &&
    playwrightSubprocess.exitCode === null &&
    playwrightSubprocess.signalCode === null
  ) {
    console.log(`Kill Playwright subprocess (reason: ${definedEndE2edReason})`);

    // In explore mode tests wait for their bound browsers, so only `SIGINT` interrupts them.
    playwrightSubprocess.kill(IS_EXPLORE ? 'SIGINT' : 'SIGTERM');
  }
};
