/**
 * Texts of `e2ed-ai help` for each subcommand.
 * @internal
 */
export const helpTexts: Readonly<Record<string, string>> = {
  browser: `e2ed-ai browser <aiRunId> <playwright-cli arguments...>
  Runs playwright-cli (from Playwright of e2ed) in the directory of AI pipeline run,
  so snapshots and other files of playwright-cli are saved there (in ".playwright-cli").
  Use it to explore the page of a test, run by "e2ed-ai test --explore":
  attach to the browser of the test by "e2ed-ai browser <aiRunId> attach <name>" (printed by "e2ed-ai test"),
  then run commands in its session: "e2ed-ai browser <aiRunId> -s=<name> <command>" ("snapshot", "find",
  "click", "fill", "eval", "requests", "console", "screenshot" and so on).
  When done, close the page of the test ("-s=<name> tab-close"), so that the test and the tests run end.
  Knowledge about playwright-cli: "e2ed-ai doc playwright-cli". Help of playwright-cli: "e2ed-ai browser <aiRunId> --help".`,
  doc: `e2ed-ai doc [name]
  Without name, prints the list of documents with their titles.
  Prints document with all its layers, in order of increasing priority:
  base instructions (from e2ed), project additions "autotests/ai/<name>.md" (committed)
  and local additions "autotests/ai/<name>.local.md" (not committed, only for this computer).
  Absent additions are just skipped. In case of contradiction, follow the later layer.
  A line "<!-- e2ed-ai include: <path> -->" in any layer is replaced by the content of the file
  (path is relative to the file with this line).
  The base layer of document "playwright-cli" is the skill playwright-cli from Playwright.
  Unknown document name is an error with the list of available documents.`,
  help: `e2ed-ai help [subcommand]
  Prints help for all subcommands or for one subcommand.`,
  script: `e2ed-ai script <aiRunId> [--env <NAME>=<value>]... <name> [arguments of the script...]
  Runs the project script "autotests/scripts/<name>.mjs" from the project directory (paths in its arguments are relative
  to it), prints its output and saves it to "<runDirectory>/scripts/<number>-<name>.log".
  Exit code is the exit code of the script. Everything after the name is passed to the script as is.
  With "--env <NAME>=<value>" (before the name, may be repeated) the script gets this environment variable
  (a prefix "<NAME>=<value> <command>" does not work in every shell).
  Works until the script ends: run "runLocalDevStand" (the dev stand) in the background.`,
  start: `e2ed-ai start
  Starts a run outside AI pipeline (to run or explore tests, to start the dev stand) in the project
  of the current directory; it is never continued by the pipeline.
  Prints JSON: aiRunId, projectDirectory, runDirectory, state.
e2ed-ai start <path to .feature file> [--new]
  Starts AI pipeline run for the spec, or continues the last unfinished run for it
  (with status "running" or "waitingForAnswer"); with "--new" always starts a new run.
  Creates empty local additions "autotests/ai/e2ed-ai.local.md" on the first run in the project
  (a run counts as the first one, until there are answers of the developer in this file).
  Waits (up to 100 seconds) until the project script "processJournal.mjs" has processed the journal of the run.
  Prints JSON: aiRunId, isFirstRunInProject, isResumed, journalProcessing (the result of this script: endReason,
  isSucceeded, outputPath), localMainDocumentPath, projectDirectory,
  runDirectory ("autotests/reports/ai/<aiRunId>", all artifacts of the run are there), specPath, state.
  To run "processJournal.mjs" again after a failure, run the same command again (without "--new").`,
  state: `e2ed-ai state <aiRunId>
  Prints state of AI pipeline run ("state.json" in the run directory).
e2ed-ai state <aiRunId> set <key> <value>
e2ed-ai state <aiRunId> append <key> <value>
e2ed-ai state <aiRunId> delete <key>
  Changes one field of the state. The state is changed only by this command.
  Value is parsed as JSON if it is valid JSON, otherwise it is a string ("phase" and "status" are always strings).
  With "--file <path>" instead of the value, the value is the content of this file: use it for JSON and for any text
  (the shell changes quotes, backticks, "$" and backslashes in arguments). "append" adds value to array field (creates it, if absent).
  "status" is one of: finished, running, stopped, waitingForAnswer.
  "set status finished" and "set status stopped" end the run of the pipeline: the command waits (up to 100 seconds) until
  the project script "processJournal.mjs" has processed the whole journal of the run, and fails (exit code 1), if it is
  not processed, although the status is set; to run the script again, run the same command again.
  Fields aiRunId, createdAt, e2edVersion, playwrightVersion, specPath, testsRuns, updatedAt are managed by e2ed-ai.`,
  test: `e2ed-ai test <aiRunId> [--env <NAME>=<value>]... [--explore [--stop-before-step '<step name>']] <test files or globs...>
  Runs tests by the pack "autotests/packs/ai.ts" (test files are relative to the current directory)
  and waits for the end of e2ed. Only one run of e2ed works in a project at a time: while another one works
  (the directory "autotests/reports/tmp" exists), the command waits for its end.
  With "--env <NAME>=<value>" (may be repeated) e2ed, its pack and tests get this environment variable
  (a prefix "<NAME>=<value> <command>" does not work in every shell).
  The tests open the pages at E2ED_ORIGIN, if it is set, otherwise on the dev stand of this run
  (its URL from "devStand.json" in the run directory), otherwise where the pack says. The output of e2ed is written to file; reports are moved to the directory
  "<runDirectory>/tests-<number>", screenshots of the run to its subdirectory "screenshots", and Playwright outputs
  of tests (trace.zip and error-context.md of failed tests) to its subdirectory "test-outputs".
  Then prints summary: end reason, counts of test runs by status,
  short error of each failed test, errors and warnings of the pack (problems of the run as a whole) and paths
  to the files. Exit code is the exit code of e2ed.
  Each call is recorded in "testsRuns" of the state.
  When the process that started the command is gone (the session of the agent is closed), the run is stopped.
  With "--explore" tests run in explore mode (without timeouts of the pack and of tests: "packTimeout",
  "testTimeout", "testIdleTimeout"; other timeouts, of steps with their own timeout, waits, navigation,
  actions and assertions, work as usual): after each test, passed or not, its browser stays open,
  and the command prints the status of the test (with the summary of its error, if any) and how to attach
  to its browser (see "e2ed-ai help browser"), or that the browser of a passed test was not published
  (at once, or at the end of the run); run the command in the background then.
  With "--stop-before-step" each test is stopped before its first step with this name (a step of a scenario or any nested
  step) and is explored in this state; the status of a stopped test is "failed", this is not an error of the test.
  The name is compared without quotes and backslashes: put it in single quotes and omit all quotes inside it.`,
};
