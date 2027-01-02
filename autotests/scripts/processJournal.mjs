/**
 * @file Processes the journal of a run of AI pipeline: `e2ed` runs this script in the background after new events
 * of the journal, as `node autotests/scripts/processJournal.mjs <aiRunId>` from the project directory.
 * The journal is the directory `autotests/reports/ai/<aiRunId>` (events in `events.jsonl`): a project may, for example,
 * send its new and changed files to a storage. This sample does nothing.
 * The pipeline waits for this script at the start and at the end of the run, so it works until everything is processed
 * and exits with a nonzero code (with the cause in its output), if something is not.
 */
