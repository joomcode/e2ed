// eslint-disable-next-line import/no-internal-modules -- without the rest of utils/ai (startup speed)
import {runJournalProcessing} from '../utils/ai/journal/runJournalProcessing';

const [, , runDirectory = ''] = process.argv;

/**
 * Background process of the processing of the journal of AI pipeline run (see `startJournalProcessing`).
 * The directory of the run may be removed at any moment, so any error just ends the process.
 */
runJournalProcessing(runDirectory).catch(() => {
  process.exitCode = 1;
});
