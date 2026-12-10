# e2ed-ai exploring the pages of tests

In phase 7 you go through the action parts of the tests by hand, in the very browsers of the tests: with their
browser state, user, test data, configuration and mocks. No reading of source gives these facts, and no agent but you
sees the running application, so exploring is done once per run, before the inventory of the action parts.

## How it works

1. Run all tests of the feature in explore mode, in the background (the command waits until the run ends):

   ```sh
   node -e "require('e2ed/bin/ai')" -- test <aiRunId> --explore <test files...>
   ```

   In explore mode e2ed disables only the timeouts of the pack and of a test (`packTimeout`, `testTimeout`,
   `testIdleTimeout`): after its last step a test stays open as long as needed. (A step without its own timeout waits
   as long as the test, so it has no limit either.) The other timeouts work as in a normal run: of the waits of e2ed
   (`waitForAllRequestsComplete`, `waitForRequest`, `waitForResponse` and the like), of navigation
   (`navigationTimeout`), of actions on elements (`selectorTimeout`) and of checks (`assertionTimeout`); a wait that
   does not end in time fails the test. As soon as a test ends, the command prints its status:
   `Test "<name>" passed`, or `Test "<name>" failed: <error>` (or another status); then, if its browser stays open, a
   line about the browser and how to attach to it. If the browser of a passed test was not published (for any reason:
   the binding failed, the worker of the test crashed after its end, the connection to the browser was lost), the
   command prints `Browser of test "<name>" was not published for exploration (<reason>)`: at once, or at the end of
   the run, when e2ed could not report it. The pack runs a limited number of tests at once (its `concurrency`): with
   more tests, the next tests start only after you close the pages of the previous ones.

2. A test that did not pass (its setup part failed) is not explored. If its browser stays open, it only shows the
   page at the moment of the error: look at it if it helps, then close the page (attach and `tab-close`, as the line
   about the browser says), the run waits for it. If the error closed the page, there is no line about the browser,
   and the test ends by itself. When the run ends, diagnose the error by its summary and the document `test-runs`,
   fix the cause and run again. If e2ed fails before the tests start (a test file or the pack does not compile or
   load), no test status is printed: the command ends with the error in its summary.

   A passed test whose browser was not published is not explored in this run. When the run ends, run this test
   alone in explore mode again (a run of the budget, like any other). If its browser is not published again, go on
   without exploring it: take what its action part needs from the exploration of the other tests and from the code,
   and write in its `explore-<test file name>.md` that it was not explored and why.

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

4. Go through the action part of each test step by step, as the spec describes it, and write down what you see.

5. Close the page of each test (`-s=<name> tab-close`): the test and the whole run end normally, and the run itself
   is checked like any other (the check of the HTML report steps included, if the project has one).

## What to collect

For each test, in `explore-<test file name>.md` in the run directory (and append the paths to `notes` in the state):

- the real URL and query string after each step;
- the elements each step needs: their existing test ids and locator parameters, or that there are none (a
  locator candidate: which component renders the element);
- texts, values and states the assertions of the spec need (enabled, selected, visible, empty states, errors);
- the requests the actions send and their responses, when a step depends on the backend;
- anything that differs from the spec or from the inventory of phase 2, and anything surprising.

Write down only what you observed, and how; mark inferences as inferences.

## Gate

If the page is not the one the spec describes, or the feature does not exist at all, it is a catastrophic problem of
the scenario: stop, report what you observed and ask a human. A small difference (another text, an extra element) is
a fact for the inventory, not a question.

## Pages that exploring cannot reach

The second page of a multi-page scenario is reached only after the actions of the first page. When phase 11 needs it,
run the partially written test in explore mode (its browser stays open on the page it reached) and explore that page
the same way. Every such run spends the budget, so do it once per page.

## Exploring is not testing

A manual reproduction is evidence about the application; it is not the test passing. A browser you explore keeps the
state of the test: do not change data or settings beyond what the steps do.
