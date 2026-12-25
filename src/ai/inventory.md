# e2ed-ai inventory

The inventory answers: **what already exists, and what has to be added, before the scenarios can be automated?**
You make it twice: in phase 2 for the setup parts of the tests (with the static check of the spec against the code),
and in phase 8 for the action parts (with the facts from exploring the pages). Its result is the plan of additions
that the implementer briefs are built from, so a mistake here becomes a mistake in the code.

You write nothing during the inventory: proposed signatures are expected, implementations are not.

## Before you search

1. The document `code-rules` with its project additions: every path you propose for a new file follows its section
   "Where code goes", and proposed signatures match how the project code is written.
2. The document `locators`, whenever a scenario checks UI.
3. The reference implementation, if the project additions name one: read it before mapping a spec, it shows how
   much (and how little) a test adds beyond its scenario.

## Mapping the spec onto tests

| Spec element                    | Test artifact                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `Scenario: <text>`              | one test file, `test('<text>', …)` verbatim                                                                |
| test identifier tag             | the same test identifier in `meta` of the test                                                             |
| `Given <actor or state>`        | setup: entity helpers, test data, configuration, navigation params                                         |
| `Given <opens a page>`          | `navigateToPage(<Page>, {…})`                                                                              |
| `When <action>`                 | one action method of a page object                                                                         |
| `Then`, or `And` after a `Then` | one assertion method of a page object, or `expect` right in the test for a check specific to this scenario |
| step order                      | call order, the same sequence                                                                              |
| every step                      | one step component with the step text verbatim (document `code-rules`)                                     |

- Steps may be written in another language than the code: map by meaning, never transliterate a step into a method
  name.
- **A step with an action or a check is one call** (document `code-rules`, "Step components"; a step that prepares data
  may have several calls of helpers). A step covering several interactions ("fills in all fields of the address form")
  becomes one page object method that performs them, not several lines in the test.
- A check specific to one scenario (its exact expected value) stays in the test as `expect` on a page object
  property; a check that is reused, or says something general about a component (shown, enabled, the content of a
  card), is a page object method.
- **The only allowed addition** is a guard assertion for the state the next action needs (an `assertShown()` before
  a click, a wait for interactivity before the first click on a page), even when the spec does not state it.
- Scenarios that differ only by the actor stay separate test files; do not merge them into one parametrized test.
- A step without a page object method yet is a task for the supporting code, never a reason to inline a selector in
  the test.

## How to search

For each scenario, work out the concrete UI and data it needs, then look for each piece. Search by several names
before concluding that something is missing: a false "missing" causes duplicated helpers, the most expensive
mistake of the inventory.

- **e2ed itself**: an action, a selector method, a matcher or a utility of e2ed (the map in `code-rules`, then the
  document `api`) before proposing a new helper or a call of Playwright.
- **Existing tests** (`autotests/tests/**`): a scenario already covered, or a test doing the same setup, is the most
  valuable thing you can find. Search by the domain terms of the step and their synonyms, not only by the step text:
  a precedent often uses other words. Every precedent found goes to the implementer brief as a file path, with what
  exactly to take from it.
- **Page objects** (`autotests/pageObjects/**`): check the methods, not only the file name: the page object may
  exist while the method the scenario needs does not. For an element inside a component of the application that marks
  its own inner elements (`locator(testId, '…')` from its `testId` prop), propose the page object of this component
  (an existing one, or a new one held by the page object of the parent), not new selectors in the page object of the
  parent (`code-rules`, "Page object API design"). For every new page object, say whether it is common or page-local
  and why: the places of the application that render the component (`code-rules`, "Where code goes").
- **Entity helpers** (`autotests/entities/**`): check whether the helper accepts the options the scenario needs (a
  missing option is a smaller task than a missing helper; say which it is).
- **Actions and mocks** (`autotests/actions`, `autotests/mocks`): an existing mock of the route the scenario needs,
  an action of navigation or of the browser state, before proposing a new one.
- **API wrappers and routes** (`autotests/api`, `autotests/routes/apiRoutes`): a scenario needing backend state that
  no route can create is a blocker, not a task.
- **Route contracts**: read the real contract in the backend (where it is: the local additions) instead of inferring
  it from the app TypeScript types. When you cannot, mark the proposed signature as `contract unverified`.
- **Types, constants, generators** (`autotests/types`, `autotests/constants`, `autotests/generators`): check what the
  application already exports for autotests before proposing a new enum. For every text of the application, fixture
  path or other value the scenarios check or use: the existing constant to reuse, or the new constant to add (its file
  and name), if the value is used in more than one file (`code-rules`, "Where code goes").
- **Locators**: find the React component that renders the element, check whether it already spreads `locator(…)` or
  receives `testId`, and follow it up the tree far enough to say whether it is static or dynamic.
- **Page routes** (`autotests/routes/pageRoutes`): the route of every page the scenario opens or reaches, and how its
  `isMatchUrl` will match the real URL of the page (`code-rules`, "e2ed building blocks").

Report facts you verified by reading the files. If you could not confirm something, say so and name what you would
need to check.

## Static facts and runtime facts

Reading source tells what the code says, not what the running page shows. Two kinds of claims look like confident
blockers but are really runtime facts: "the app does not render X" (a configuration default may hide it, see the
project additions) and any route, query shape or field name inferred from the app types. Never treat them as
blockers: in phase 2 check them statically as far as possible and mark the rest to check in phase 7; in phase 8 they
are already checked by the explore notes.

## Check every claim

Before using the inventory, check **every** "missing" and "no precedent" claim yourself: grep for the name, its
synonyms and the domain terms of the step. A false "missing" turns into a duplicated helper; a false runtime claim
turns into a false blocker. Neither becomes a blocker until it is checked.

## Output

Write the inventory to the run directory (`inventory-setup.md` in phase 2, `inventory-actions.md` in phase 8) and
append its path to `notes` in the state. Sections, in this order (omit a section only when it is empty):

### Blockers

What makes a scenario unautomatable as written: the scenario, what is missing (no backend way to create the data,
expected behavior defined nowhere, an element the application never renders), and what decision or backend work would
unblock it.

### Runtime facts to verify

Claims that depend on the running application (phase 2 only): one line each, the claim and what reading it came
from.

### Already covered

Scenarios or parts that existing tests already implement: the file and how exact the match is.

### Reuse

What the code should build on, as `path — what it gives`, including the page object methods and entity helper options
that will actually be called, and the precedents for each test.

### Additions

Grouped by layer (locators, API wrappers and routes, entity helpers and actions, page routes and page objects); a
mock of the project (`mocks`, if the project has this directory) goes to the group of entity helpers and actions; a
shared piece (a type, a constant, a generator, a fixture, a utility) goes to the group of the layer that needs it
first. Each item:

```
<kind>: <name>
  path:      <path by the project rules>
  needed by: <scenarios>
  proposal:  <signature or locator wiring, one or two lines>
  notes:     <only if a real choice has to be made>
```

`<kind>` is one of `locator`, `api wrapper`, `route`, `entity helper`, `action`, `mock`, `page object`,
`page object method`, `type`, `constant`, `generator`, `fixture`, `util`. For a locator, the proposal names the
component file, the element, static or dynamic, and the `testId` or locator parameter (for list items the parameters
of a row: the entity id, or the value used as React `key`, and the row index, both recommended; document `locators`).

### Open questions

Only questions that block the implementation and that the spec, the code and the existing tests do not answer.

## Scope

Propose the minimum that makes the scenarios automatable: no locators "for future tests", no refactoring of existing
helpers unless a scenario cannot work without it (and then say why). Prefer adding to changing: when a proposal still
changes existing code that other tests use, say why adding a new piece is not enough, and list its users (tests,
directly or through other page objects and helpers), found by searching the code.
