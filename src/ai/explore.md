# Exploring a page in the browser of a test

A test run in explore mode keeps its browser open, so you can work with the page exactly as the test sees it: with its
user, test data, configuration, browser state and mocks. No reading of source and no plain browser give these facts. Use
it to see how the application behaves in the state that a test creates, to find locators, to investigate a failure. This
document is for any agent; what only the AI pipeline does is in the last section. You are in the pipeline only if you
follow its playbook (the document `e2ed-ai`, the skill `e2ed-ai`); otherwise skip that section. All commands are run
from the project directory. A run of `e2ed-ai` (`aiRunId`), the stand and the ways to run tests are in the document
`test-runs`.

## How it works

1. Run the tests in explore mode, in the background (the command waits until the run ends). Use the background mode of
   your tool that runs commands, not `&` or `nohup`: when the process that started the command is gone (the session is
   closed), the run is stopped:

   ```sh
   node -e "require('e2ed/bin/ai')" -- test <aiRunId> --explore <test files...>
   ```

   In explore mode e2ed disables only the timeouts of the pack and of a test (`packTimeout`, `testTimeout`,
   `testIdleTimeout`): after its last step a test stays open as long as needed. (A step without its own timeout waits as
   long as the test, so it has no limit either.) The other timeouts work as in a normal run: of the waits of e2ed
   (`waitForAllRequestsComplete`, `waitForRequest`, `waitForResponse` and the like), of navigation
   (`navigationTimeout`), of actions on elements (`selectorTimeout`) and of checks (`assertionTimeout`); a wait that
   does not end in time fails the test. As soon as a test ends, the command prints its status: `Test "<name>" passed`,
   `Test "<name>" stopped before step "<step>"` (see "Stopping before a step"), or `Test "<name>" failed: <error>` (or
   another status); then, if its browser stays open, a line about the browser and how to attach to it. The pack runs a
   limited number of tests at once (its `concurrency`): with more tests, the next tests start only after you close the
   pages of the previous ones.

2. A failed test is not explored. If its browser stays open, it only shows the page at the moment of the error: look at
   it if it helps, then close the page (attach and `tab-close`, as the line about the browser says), the run waits for
   it. If the error closed the page, there is no line about the browser, and the test ends by itself. When the run ends,
   diagnose the error by its summary and the document `test-runs`, fix the cause and run again. If e2ed fails before the
   tests start (a test file or the pack does not compile or load), no test status is printed: the command ends with the
   error in its summary.

   If the browser of a passed or stopped test was not published (for any reason: the binding failed, the worker of the
   test crashed after its end, the connection to the browser was lost), the command prints
   `Browser of test "<name>" was not published for exploration (<reason>)`: at once, or at the end of the run, when e2ed
   could not report it. When the run ends, run this test alone in explore mode again.

3. Attach to the browser of each test and run `playwright-cli` commands in its session:

   ```sh
   node -e "require('e2ed/bin/ai')" -- browser <aiRunId> attach <name>
   node -e "require('e2ed/bin/ai')" -- browser <aiRunId> -s=<name> snapshot
   ```

   The commands of the browser CLI are described in the document `playwright-cli`; the most useful here: `snapshot` (the
   accessibility tree with element refs `eN`), `find`, `click`, `fill`, `type`, `press`, `hover`, `select`, `eval`
   (JavaScript on the page or on an element), `requests`, `console`, `screenshot`. Find elements by the test id
   attribute of the project: the option `testIdAttribute` of the attributes options of the locators of the project (the
   document `locators`: the project additions give its value). Use a CSS selector by this attribute, like the selectors
   of the tests: `click "[<testIdAttribute>='<testId>']"`, or `querySelector('[<testIdAttribute>=…]')` in `eval`. Never
   use `getByTestId(…)`: like Playwright, the CLI searches by it the attribute `data-testid`, not the test id attribute
   of the project, and finds nothing if they differ. The locator attributes (the test id attribute and the parameter
   attributes) are not in the snapshot: read them with `eval "el => el.getAttribute('<attribute>')" eN`. Snapshots and
   other files of the CLI are saved in the run directory.

4. Close the page of each test (`-s=<name> tab-close`): the test and the whole run end normally, and the run itself
   is checked like any other (the check of the HTML report steps included, if the project has one). Until then no other
   run of e2ed can start in this project.

## Stopping before a step

To explore a state in the middle of a test, stop the test before a step; do not write a copy of the test with a part
of its steps:

```sh
node -e "require('e2ed/bin/ai')" -- test <aiRunId> --explore --stop-before-step 'Clicks the Save button' <test file>
```

The test runs as usual up to the step and stops before it: the step and everything after it are not executed, and the
browser stays open on this state.

- The name of the step is its text without the keyword (`Given`, `When`, …), copied from the spec or the test. Put it in
  single quotes and omit all quotes inside it, single and double, escape nothing: names are compared without quotes of
  any kind and backslashes, and with single spaces instead of any spaces; the case of letters matters.
- It may be a step of the scenario or any step inside it, as they are named in the HTML report (a step of a page object,
  an action like a click). The test stops before the first step with this name.
- If the step that you need is not the first one with its name, stop before the nearest previous step with a unique name
  and go on by hand.
- Run one test at a time: another test with the same step stops too, and a test without it runs to its end.
- `Test "<name>" stopped before step "<step>"` is the expected result, although the status of this test in the summary
  is `failed`, with the error `Test stopped before step …`, a `Pack error:` about an unsuccessful test and a nonzero
  exit code: this is not an error of the test.
- `Test "<name>" passed: it has no step "<step>" …`: the test ran to its end without this step; check the name. A test
  that failed before the step prints its own error.

## Exploring is not testing

A manual reproduction is evidence about the application; it is not the test passing. A browser you explore keeps the
state of the test: do not change data or settings beyond what the steps do.

## In the AI pipeline

At stage 2 of phase F7 (playbook), when the setup parts of all tests pass, you go through the action parts of the tests
by hand, in the very browsers of the tests. No agent but you sees the running application, so all facts for the action
parts are collected here: take the tests one by one, go through the action part of each test step by step, as the spec
describes it, and write down what you see. Each test is explored once. What to do with a test that failed at this stage:
the playbook, F7.

If the browser of a test is not published again in its own explore run (a run of the budget, like any other), go on
without exploring it: take what its action part needs from the exploration of the other tests and from the code, and
write in its `explore-<test file name>.md` that it was not explored and why.

### What to collect

For each test, in `explore-<test file name>.md` in the run directory (and append the paths to `notes` in the state):

- the real URL and query string after each step;
- the elements each step needs: their existing test ids and locator parameters, or that there are none (a
  locator candidate: which component renders the element);
- texts, values and states the assertions of the spec need (enabled, selected, visible, empty states, errors);
- the requests the actions send and their responses, when a step depends on the backend;
- the facts that the inventory of phase F2 left to check (`inventory-setup.md`, "Runtime facts to verify"): for each one
  about this test, whether it is true;
- anything that differs from the spec or from the inventory of phase F2, and anything surprising.

Write down only what you observed, and how; mark inferences as inferences.

### Gate

If the page is not the one the spec describes, or the feature does not exist at all, it is a catastrophic problem of the
scenario: stop and ask (playbook, "Questions to a human"), with what you observed. A small difference (another text, an
extra element) is a fact for the inventory, not a question.

### Pages that exploring cannot reach

The second page of a multi-page scenario is reached only after the actions of the first page. When phase F11 needs it,
run the written test in explore mode with `--stop-before-step` and the first step on that page, and explore the page the
same way. Every such run spends the budget, so do it once per page; it is not an attempt to fix a failure.
