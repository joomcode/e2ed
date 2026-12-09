# e2ed-ai exploring the pages of tests

In phase 7 you go through the action parts of the tests by hand, in the very browsers of the tests: with their
browser state, user, test data, configuration and mocks. No reading of source gives these facts, and no agent but you
sees the running application, so exploring is done once per run, before the inventory of the action parts.

## How it works

1. Run all tests of the feature in explore mode, in the background (the command waits until the run ends):

   ```sh
   node -e "require('e2ed/bin/ai')" -- test <aiRunId> --explore <test files...>
   ```

   In explore mode e2ed disables the timeouts of the pack and of a test (`packTimeout`, `testTimeout`,
   `testIdleTimeout`): a test may stay open as long as needed. The timeouts of single actions and checks
   (`navigationTimeout`, `selectorTimeout`, `assertionTimeout`) stay. After each test its browser stays open, and the
   command prints for each test how to attach to its browser. The pack runs a limited number of tests at once (its
   `concurrency`): with more tests, the browsers of the next tests appear only after you close the pages of the
   explored ones.

2. If the setup part of a test fails, the test ends with an error and its browser is not published: diagnose it by
   the document `test-runs`, fix the cause, run again.

3. Attach to the browser of each test and run `playwright-cli` commands in its session:

   ```sh
   node -e "require('e2ed/bin/ai')" -- browser <aiRunId> attach <name>
   node -e "require('e2ed/bin/ai')" -- browser <aiRunId> -s=<name> snapshot
   ```

   The commands of the browser CLI are described in the document `playwright-cli`; the most useful here: `snapshot`
   (the accessibility tree with element refs `eN`), `find`, `click`, `fill`, `type`, `press`, `hover`, `select`,
   `eval` (JavaScript on the page or on an element), `requests`, `console`, `screenshot`. Attributes like
   `data-test-id` or `data-testid` are not in the snapshot: read them with `eval "el => el.getAttribute('data-test-id')" eN`.
   Snapshots and other files of the CLI are saved in the run directory.

4. Go through the action part of each test step by step, as the spec describes it, and write down what you see.

5. Close the page of each test (`-s=<name> tab-close`): the test and the whole run end normally, and the run itself
   is checked like any other (the check of the HTML report steps included).

## What to collect

For each test, in `explore-<test file name>.md` in the run directory (and append the paths to `notes` in the state):

- the real URL and query string after each step;
- the elements each step needs: their existing `data-test-id`/`data-testid` and locator parameters, or that there are none (a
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
