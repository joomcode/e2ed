import {spawn} from 'node:child_process';
import {join} from 'node:path';

import {getE2edDirectory} from '../getE2edDirectory';

import {releaseJournalLock, takeJournalLock, updateJournalLock} from './journalLock';

/**
 * Starts the processing of the journal in a separate background process and does not wait for it.
 * If the journal is already being processed, does nothing: that process sees the new events itself.
 * @internal
 */
export const startJournalProcessing = (runDirectory: string): void => {
  if (!takeJournalLock(runDirectory)) {
    return;
  }

  const processingProcess = spawn(
    process.execPath,
    [join(getE2edDirectory(), 'bin', 'processAiJournal.js'), runDirectory],
    {detached: true, stdio: 'ignore', windowsHide: true},
  );

  // the process that did not start has no pid
  processingProcess.once('error', () => {});

  if (processingProcess.pid === undefined) {
    releaseJournalLock(runDirectory);
  } else {
    updateJournalLock(runDirectory, processingProcess.pid);
  }

  processingProcess.unref();
};
