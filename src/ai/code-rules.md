# e2ed autotests code rules

These rules apply to writing and reviewing code under `autotests/**` of the project
(tests, page objects, routes, API wrappers, entity helpers, types and constants).
They are for anyone who writes or reviews this code, including the AI pipeline of e2ed.
What goes into which directory of `autotests` is the section "Where code goes"; the project refines the placement and
sets the naming in its additions to this document. How to mark up application code with locators is the document
`locators`.

## Deterministic tests

A test runs the same way every time: no random values and no random choices, one path through the application, so
that a failure is reproducible. A scenario of a spec is a linear sequence of steps without conditions, so its test
has as few branches as possible, ideally none: it does not choose what to do or what to check by the state of the
page or of the data.

## e2ed building blocks

A short map of what e2ed gives. The full list of its API, with signatures and descriptions, is the document `api`
(`node -e "require('e2ed/bin/ai')" -- doc api`): read it before writing your own helper or code over Playwright for
something this map does not name, e2ed may already have it.

- **Test.** `test(name, options, testFn)` from the project (`autotests`); `options.meta` holds the test identifier.
  A test file always contains exactly one test: e2ed supports only one test per file.
- **Steps.** `Given`, `When`, `Then`, `And`, `But`, `Star` from `e2ed`: one step component per scenario step
  (see "Step components"). `step(name, body)` from `e2ed` is a technical step for grouping inside page objects
  and helpers, not a scenario step.
- **Pages.** A page object extends `Page<PageParams>` (from `e2ed`), or the base page of the project over it, and
  returns its route from `getRoute()`.
  - `navigateToPage(PageClass, pageParams)` (from `e2ed/actions`) creates the page object, opens the URL of its
    route, waits until the page is loaded (`DOMContentLoaded`, then no new requests for
    `maxIntervalBetweenRequestsInMs`), checks that the document URL matches the route and returns the page object.
    Use it to open a page at the start of a test or a step.
  - `assertPage(PageClass, pageParams)` does the same without navigation: it waits until the current page is loaded,
    checks its URL against the route and returns the page object. Use it when the app itself opened the page
    (a click on a link, a redirect, a form submit).
  - Both are customized by the page object: `navigateToPage(url)` (how to open the URL), `assertPage(isMatch, url)`
    (what to check), `waitForPageLoaded()` (how to wait until the page is loaded), hooks `init`,
    `beforeNavigateToPage`, `afterNavigateToPage`, `beforeAssertPage`, `afterAssertPage`, and
    `static navigationTimeout`.
  - The URL check is `route.isMatchUrl(documentUrl)`. By default it is `documentUrl.includes(route.getPath())`,
    so everything `getPath()` returns (including a query string, if the route puts it there) must be in the URL.
    A route overrides `isMatchUrl` when the URL legitimately differs (extra query params, redirects).
  - `reloadPage(page)` reloads the current page and waits for it like a navigation; `backPageHistory(page)` and
    `forwardPageHistory(page)` go back and forward in the history of the browser.
- **Routes.** Page routes extend `PageRoute<RouteParams>` (`getPath()`, `getOrigin()`, `isMatchUrl()`); API routes
  extend `ApiRoute` (method, URL, request and response types). Projects usually have their own base classes over
  them: routes extend these classes and never rebuild paths by hand.
- **Selectors.** Page objects build selectors with the project's `locator(…)` and the `Selector` methods (`find`,
  `findByTestId`, `findByLocatorParameter`, `filter`, `filterByTestId`, `filterByLocatorParameter`, `nth`,
  `withText`); lazy properties (`textContent`, `value`, `visible`, `exists`, `count`, `checked`,
  `boundingClientRect`, …) and methods (`getLocatorParameter`, `getAttribute`, `hasAttribute`, `getStyleProperty`,
  `getTestId`, `hasTestId`, …) read state.
- **Actions** (from `e2ed/actions`): `click`, `doubleClick`, `typeText`, `clearInput`, `pressKey`, `hover`,
  `clearHover`, `focus`, `blur`, `check`, `selectOption`, `setFilesToUpload`, `dispatchEvent`, `scroll`,
  `scrollIntoView`, `dragTo`, `switchToTab`, `switchToMainTab`, `waitForNewTab`, `switchToIframe`,
  `switchToMainWindow`, `setCookies`, `getCookies`, `takeScreenshot`, `takeElementScreenshot`,
  `getBrowserConsoleMessages`, `getBrowserJsErrors`, … Each of them logs itself in the report.
- **Assertions** (from `e2ed/actions`): `assertUrlMatchRoute(url, route)`, `assertNumbersAreApproximatelyEqual`,
  `assertDistanceBetweenSelectorsGte` and `assertDistanceBetweenSelectorsLte`.
- **Expectations.** `expect(actual, description)` from `e2ed` with its matchers: `eql`, `notEql`, `ok`, `notOk`,
  `contains`, `notContains`, `gt`, `gte`, `lt`, `lte`, `match`; for a selector itself, `toBeInViewport` and
  `toMatchScreenshot`. A lazy selector property passed as `actual` (not awaited) is retried by these matchers until
  the check passes (see "Stable assertions"). Generic matchers of Playwright (`toBe`, `toEqual`, `toMatchObject`, …)
  are available too, but they check the value once, without retries; the matchers of Playwright for its objects
  (`toBeVisible`, `toHaveText`, …) do not work with selectors of e2ed.
- **Network.** `waitForRequest`, `waitForResponse` (and their `…ToRoute` variants) wait for browser traffic;
  `mockApiRoute` and `mockWebSocketRoute` (and `unmock…`) mock it for the whole test; requests of the test itself
  (test data) go through entity helpers, and they go through the project API wrappers.
- **Waiting.** Wait for a state of the page with a retried check: `expect` on a lazy selector property waits until
  the state is reached. Only when no such check can express the awaited state, `waitForInterfaceStabilization` waits
  until the interface stops changing (the end of an action or an animation). `waitForAllRequestsComplete` waits for
  requests; `waitForStartOfPageLoad` only before a navigation or a reload that the test does not start itself.
  `waitForTimeout` only for a pause that the scenario itself requires (for example, to check that something does not
  happen within some seconds), never to wait for the application.
- **Utilities.** `log(…)`, `assertValueIsDefined(…)`, `getDocumentUrl()` and `getDocumentTitle()` (from
  `e2ed/utils`), `createClientFunction` (code in the browser), `useContext` (state shared inside one test run).

## Playwright API

Tests work through the API of e2ed: its actions, selectors, `expect` and utilities. Every action of e2ed is a step in
the report with the description of its selector, and this API is developed together with the tests. Playwright itself
is used only when e2ed has no means for the task, and only through two functions:

- `selector.getPlaywrightLocator()`: the Playwright `Locator` of this selector, built at the moment of the call, in the
  current tab (and in the iframe after `switchToIframe`). For what an element can do and e2ed cannot: read an
  attribute of every item of a list in one round trip (`evaluateAll`), drop files on an element (`drop({files})`).
- `getPlaywrightPage()` from `e2ed`: the Playwright `Page` of the current tab (the one chosen by `switchToTab`,
  otherwise the main one). For the page and the browser context: init scripts (`addInitScript`), permissions
  (`context().grantPermissions`), routes and events of the page.

- Before writing such code, make sure that e2ed has nothing for it: the map above, then the document `api` (all
  exports of e2ed with signatures and descriptions).
- Never in a test: only inside a method of a page object or an action in `actions`, under a name that says what it
  does. An interaction with the interface is wrapped in `step(name, body)` from `e2ed`, so that it appears in the
  report like the actions of e2ed.
- Never repeat through Playwright what e2ed has: no `locator.click()` instead of `click`, no `page.goto` instead of
  `navigateToPage`, no waits of Playwright instead of the `waitFor…` actions, no `expect` of
  Playwright instead of `expect` from `e2ed`.
- Never use `getByTestId` of Playwright (`page.getByTestId`, `locator.getByTestId`): it searches the attribute
  `data-testid`, not the test id attribute of the project (`testIdAttribute` of the attributes options of the
  locators). Elements are found by the selectors of the project (`locator`, `findByTestId`).
- Every such place is named in the report of the work, with what e2ed lacked for it: these are candidates for new
  actions of e2ed.

## Where code goes

The directories of `autotests`. Before adding anything, look for an existing piece to reuse (existing tests, page
objects, helpers, constants and types; in the pipeline the inventory finds them, document `inventory`).

Code of autotests imports other directories of autotests through the path alias `autotests/*`
(`autotests/pageObjects/pages`, `autotests/constants/<domain>`); relative paths are only for imports inside one
directory, and in `packs` and `configurator`. A directory imported as a whole has an `index.ts`: a new file of it
gets an export there, in the order the index keeps (except the directory of a page: its `index.ts` exports only the
page); a directory without `index.ts` is imported per file.

- `tests`: one test per scenario, one test per file; a test implementing a scenario of a spec has the title of the
  scenario verbatim. It composes the pieces below and holds the expectations specific to its scenario. A test defines no
  helper functions of its own (besides the bodies of the test and of its steps): a helper that a test needs is a method
  of a page object when it works with one page or its part, a function of `entities` when it works with a business
  entity, an action of `actions` when it works with the browser but not with one page (a mock of an API route, a special
  way of navigation, a reusable check of the browser state), or a function of `utils` when it is general. So tests reuse
  code instead of repeating their own helpers. A test imports only: the `test` function of the project (`autotests`),
  page objects, entity helpers, actions (and the mocks of the project), constants, generators, fixtures, utilities,
  routes (to wait for or to mock their requests), types (type imports, also from the application), and `e2ed`,
  `e2ed/actions`, `e2ed/constants`, `e2ed/utils`, `e2ed/types`. A test never imports `api` (entity helpers call the API
  wrappers), `selectors` (selectors are built only in page objects), `context` (the state of a test run is kept and read
  by actions, entity helpers and page objects), `hooks`, `configurator` and `packs` (the setup of the project).
- `pageObjects` (`pages`, `components`): pages and their parts: selectors and methods over their elements. A file of
  a page exports only the page itself. A page object of a part of a page is either common or page-local; to decide,
  search the code of the application for the places that render the component (its name and its imports):
  - common, in `pageObjects/components`: the application renders the component on several pages or inside a
    component whose page object is common, or its page object is used outside its page (imported by tests, other
    pages or components, for example an item of a list returned to tests), even if it is rendered only on this page;
  - page-local, next to its page: the component is rendered only on this page, and only the page objects of this page
    use its page object. A page with page-local parts lives in its own directory `pageObjects/pages/<Page>/`: the
    page, its parts, and `index.ts` that exports only the page. A page-local page object that becomes needed
    elsewhere moves to `pageObjects/components`.
- `routes` (`pageRoutes`, `apiRoutes`): page and API routes.
- `types`: types used in more than one file (section "Reusable types and generators"). Only files of `types` export
  types: a type used by a single file stays in it, not exported, and moves to `types` when a second file needs it.
  The other place that exports types is `configurator/types`: the common types of the project that depend on its
  configuration (see `configurator`).
  - `types/entities/<domain>`: types of domain entities: the canonical type of an entity, its branded ids, unions of
    its states and kinds, params of its entity helpers. Tests, page objects, entity helpers and API wrappers import
    them from here.
  - types of API routes: only the types that describe the request and the response of the route (the project
    additions say which exactly). A type of an entity that they use inside and that appears anywhere else is
    declared in `types/entities` and imported into the type of the route.
  - other `types/<topic>`: shared types not tied to one entity (events of analytics, mocks, server requests).
  - A type that the application code already has is imported from it (a type import), not redefined.
- `api`: thin wrappers over backend routes, one route each (section "API wrapper contracts"). API wrappers pass their
  params through: defaults and transformations of domain data belong to `entities`. Only `entities` import them: when
  an entity helper lacks an option, extend the helper instead of calling the wrapper.
- `entities`: reusable business logic of test data: creating users, orders and other entities through the API
  wrappers, with their defaults and dependencies (section "Entity helper signatures").
- `actions`: reusable actions not tied to business logic: compositions of e2ed actions, mocks of API routes for the
  browser, special ways of navigation.
- `mocks` (if the project has this directory): mocked routes and mock functions of the project that a page gets in its
  `mocks` (requests of the application server and of the browser). A mock only for the browser is an action of
  `actions`.
- `utils`: reusable general utilities: functions without business logic and without the browser.
- `utils/external.ts`: the only place where autotests take functions from the application code, and these are only
  pure functions from separate files of the application. It re-exports them, and all other files import them through
  `autotests/utils`, never from the application directly. The rule of the import chain of `constants/external.ts`
  (below) applies here too: no package may be reached through runtime imports. Together, `constants/external.ts`
  and `utils/external.ts` keep all runtime dependencies of autotests on the application explicit and in one place
  each.
- `constants`: reusable constants, one file per domain (`constants/<domain>`). A constant is a primitive, an object
  or array literal or an enum, never a function or a class (they go to `utils`, `generators` and other directories
  of runtime code): texts of the application that tests check, default values of entity helpers (`default…`),
  configuration objects, lists (`as const`), ids, limits, paths of fixture files. Only files of `constants` export
  constants: a constant used in more than one file (two tests of a feature, a test and a page object) is defined once
  in `constants` under a name that says what it is, and imported everywhere; never repeat it as a literal.
  Other places export values that look like constants, and this is correct: `configurator/constants.ts` exports the
  common constants of the settings of the project (see `configurator`), `fixtures` export static test data, and each
  file of `packs` exports its pack.
- `constants/external.ts`: the only place where autotests take constants from the application code (primitives,
  object and array literals, enums; functions go through `utils/external.ts`). It re-exports them, and all other files
  import them from `autotests/constants/external`, never from the application directly; type imports from the
  application are allowed anywhere.
  - Re-export only from application files whose runtime imports lead, through the whole chain, only to other files of
    the application of the same kind, never to a package (React, a UI library, any dependency of the application).
    Autotests run in their own environment: in CI, in the Docker image of e2ed, without `node_modules` of the
    application. A package reached through such a chain is missing there, and the tests fail on loading, although
    locally, with the `node_modules` of the application at hand, they may pass. Type imports in these files are fine:
    they are erased.
  - If the needed value is exported from a file with other runtime imports, move the value to a separate file in the
    same directory, without such imports, and import it from this file both in the application (at the old place) and
    in `constants/external.ts`.
- `generators`: functions that produce values (test data, bodies of mocks). They are deterministic: the same
  arguments give the same value, except a value that the backend requires to be unique (section "Reusable types and
  generators").
- `fixtures`: static test data, usually large: files (images, documents) and ready-made data objects (an example
  user, a full product). Technically the objects look like constants (literals of objects), but they have another
  nature: they are fixtures, sample data of tests, not values of the application or of the settings.
- `configurator`: the configuration of the project for e2ed, with a fixed structure: settings of the packs and of the
  report, hooks of the runs, `configurator/constants.ts` (the common constants of the settings of the project) and
  `configurator/types` (the common types of the project that depend on its configuration). It is the shared setup
  of all tests: code in `configurator` is not changed while writing tests.
- `selectors`: the functions of the project that build selectors (`locator`, `createSelector`, …); only page objects
  import them.
- `context`: stores of `useContext` from `e2ed`, one file per kind of state of a test run; `useContext` is called
  only here; actions, entity helpers and page objects use them.
- `hooks`: functions that e2ed calls for each test run, wired into the `test` function of the project
  (`createTestFunction`).
- `packs`: the packs, compiled separately from the tests: they import only `configurator`, `e2ed/configurator` and
  other packs.
- `specs`: the Gherkin specs (`.feature`) that tests implement.
- `reports`: the output of the runs (reports of e2ed, screenshots, traces, the run directories of
  `e2ed-ai`), ignored by git: never commit it.

## API wrapper contracts

Files under `autotests/api` are thin wrappers over backend routes.

- Match required and optional parameters to the backend route contract exactly. Verify it in the backend (its API
  description or code): the app's own TypeScript types are a downstream copy and are routinely looser.
- Do not make a backend-required field optional just because a higher-level helper can create a default value.
- When a test calls a route whose response is typed for app code, refine that response type to use the branded ids
  of autotests (usually only string `id` → branded `id`) instead of forcing the result with `as`.

## Entity helper signatures

Files under `autotests/entities` create reusable test entities and may compose several API calls.

- If several entities must belong to the same user, explicitly pass the same user through all calls.
- Prefer explicit setup in tests when ordering matters: if one entity must exist before an action, create it in the
  test before opening the page rather than hiding that dependency in navigation.
- An entity helper may accept either an existing entity or params for creating one, but model this as an explicit
  union such as `OrderParams | {order?: Order} | undefined`.

## Reusable types and generators

- Prefer named reusable types or enums over inline string unions when the same concept is used in several files.
- Route params, page params and page object methods import shared types instead of redefining equivalent unions.
- Never derive a type from code with type operators (`ReturnType`, `Parameters`, `InstanceType`,
  `Awaited<ReturnType<…>>`, indexed access into a class or a function): a type used in more than one place is declared
  once in `autotests/types` (types of entities in `autotests/types/entities`) and imported. A variable holding a page
  object is typed by its class (`let cartPage!: CartPage`).
- Generators and tests use no random values. The only exception is a value that the backend requires to be unique
  (for example, the email of a new user or the SKU of a new product): it is unique, but its shape stays the same.

## Entity type modeling

Keep one canonical type per domain entity and keep helper signatures honest.

- Work with a single canonical entity type across the codebase (for example, one `Product`).
- Do not widen a type guard or a factory to also accept or return a partial variant of the entity: a guard named
  `isProduct` establishes `Product` and nothing else; a factory typed to return `Product` does not start returning
  a partial shape via overloads.
- If a source can supply only part of an entity, make the fields it cannot provide optional on the canonical type;
  do not introduce a parallel type and thread it through guards, factories and page objects.
- Add a dedicated guard for a variant only when there is a real need to distinguish it at runtime.

## Branded types

- Do not weaken branded types with unions like `MerchantId | string`.
- Keep the branded type and cast only at trusted boundaries; a default branded constant is declared like
  `defaultMerchantId = '…' as MerchantId`.

## Undefined values and casts

Prefer explicit runtime checks over unsafe casts.

- Do not use `as unknown` to force a value into the needed type.
- If a value can be `undefined`, check it with `assertValueIsDefined` (from `e2ed/utils`); in entity helpers it
  also gives clearer test errors.
- Avoid postfix non-null assertions like `result!` when the value may stay `undefined`. The declaration-site
  `let page!: ProfilePage` of "Variables assigned inside steps" is a different construct and is the required
  form there.
- If a wrapped step may swallow or reroute errors, make sure the function cannot return `undefined` silently.
- Do not add casts that are not required: a literal that already belongs to a union needs no `as`
  (`sortOrder = 'asc'`, not `'asc' as SortOrder`). If TypeScript still complains, fix the surrounding type.

## Page object API design

Page objects own selectors, locators, UI actions and UI assertions.

- Do not pass raw selectors to page object methods except through the page object constructor.
- If a method chooses a tab, a status or a mode, pass a domain enum or a named union, not a selector.
- Expose page params as optional page properties assigned once in `init()` (call `super.init()`, if it exists, then
  `Object.assign(this, {…})` from `this.pageParams`) instead of re-reading `this.pageParams` in separate methods.
- Hide UI peculiarities behind named page object methods: if a control needs a quirk (a mouse offset, a hover
  before a click, a wait), put it in one method with a clear name instead of repeating it inline in tests.
- Selectors of a page object are built directly from its `testId`: `locator(this.testId, 'X')`, without
  `this.self.findByTestId(…)`. When the root is found as `locator(this.testId)`, the `testId` is unique on the page,
  and so are all the ids derived from it.
- Searching inside `self` is needed only when the root of the page object is unique only inside a parent (several
  copies of the component are in the DOM, or the component got a static `testId` although it is rendered in several
  places). Then the page object takes the parent selector, finds its root inside it and builds all child selectors
  inside this root: `constructor(…, parent?: Selector)`,
  `this.self = parent ? parent.findByTestId(this.testId) : locator(this.testId)`,
  `this.title = this.self.findByTestId(this.testId, 'Title')`. Filling selectors in the constructor is normal for
  such page objects.
- Select by locator parameters right in the locator: `locator(this.testId, 'Row', {productId})`.
  `filterByLocatorParameter(…)` is only for filtering a selector that is already given (for example, `self` found
  inside a parent).
- One page object corresponds to one component of the app: do not assemble a page object from parts of different
  components, they drift apart when the app changes. An exception is a block that is a separate unit of the
  interface without its own component in the code.
- A static `testId` is written in the page object itself, not passed to its constructor.
- One `testId` gets either a page object or a selector, not both; do not duplicate selectors.
- Locators repeated inside a common widget in several places (a tooltip, a field) belong to one page object of this
  widget, reused everywhere.
- A component of the application that marks its own inner elements (it calls `locator(testId, '…')` with the `testId`
  from its props: a field, a file uploader, a checkbox, a dialog) gets its own page object (common or page-local, see
  "Where code goes"), even if the tests use only one of its elements. The page object of the parent holds an instance
  of it, created from the id that the parent passes to the component:
  `readonly fileUploader = new FileUploader(getTestId(this.testId, 'FileUploader'))`, and never declares selectors of
  the inner elements of this component (`locator(this.testId, 'FileUploader', 'Error')`). Before creating such a page
  object, search `autotests/pageObjects` for an existing one, by the name of the component and by its test ids.
- If the page object of the parent already declares selectors of the inner elements of such a component, new elements
  still go to the page object of the component. The existing selectors stay (other tests use them): name them in the
  report of the work as duplicates to remove later.
- Page objects should not grow large: when one does, extract child page objects from it (blocks, tabs, sections:
  there almost always are some), to keep it easy to maintain and control.

## Lists in page objects

Model repeated UI blocks as lists of page object instances, not as methods receiving arbitrary selectors or ids.

- Put stable locator parameters on the root DOM node of every list item: the entity id (a friendly id, or the value
  used as React `key`) and the index of the row (indexes are recommended, see the document `locators`).
- Create a small page object for the repeated item (for example, `CommentCard`), pass the root selector (and, when
  useful, the id from the locator parameter) to its constructor, and put item-specific selectors and actions in it.
- On the parent page object, expose a reader such as `readCommentCards(): Promise<readonly CommentCard[]>` that finds
  the root elements, reads their ids from locator parameters and creates item instances. Use it when the test needs
  the ids (to correlate with entity data) and the list is short.
- Avoid one page object instance with many methods accepting ids or selectors to emulate different rows.
- Know the price of reading an id: `getLocatorParameter` is a round trip, and resolving the ids of a whole list
  before asserting can exhaust `testIdleTimeout` with a generic-looking timeout. When the test does not need the
  ids, read the count once and index into it (`count`, then `nth(index)` in the loop) inside one assertion method.

## Actions and assertions

Keep actions and assertions separate.

- Action methods click, type, hover, select, fill, open, close or otherwise change UI state.
- Assertion methods and helpers starting with `assert…` only verify state and never change it.
- Avoid hidden assertions inside actions unless the check is intentionally part of waiting for the action to
  finish.
- Put scenario-specific expectations in the test body, not in generic action helpers.
- A click right after navigation can silently do nothing before the app finishes hydrating: the node exists, the
  click lands, no handler fires, and the test fails later with no error at the click itself. A guard assertion for
  interactivity before the first click on a page is a legitimate check, not an extra one.

## Step components (Given / When / Then)

A test implementing a `.feature` scenario structures its body as step components imported from `e2ed`: `Given`,
`When`, `Then`, `And`, `But` and `Star` (for a `*` step). The project checker (`node autotests/scripts/lint.mjs`)
compares them with the scenario once the test identifier links both sides, and a check of the HTML report steps (if
the pack of the project has one) does the same for each run, so the shape is not stylistic:

- One `await <Kind>('<step text>', async () => {…})` per scenario step, in the scenario order, with the page object,
  entity helper or action call, or the `expect` specific to the scenario, of that step inside the callback.
- The number of calls in a step:
  - a step with an action or a check has one call (or one `expect` specific to the scenario); a guard assertion may go
    before it;
  - a step that prepares data has as many calls of helpers as it needs (for example, to create a user, to set the tier
    of this user and to create a product).
- The kind matches the spec keyword exactly: a spec `And` step is `And(…)` in the test, never normalized to
  `Then(…)`.
- The step text is copied byte-for-byte from the spec as a plain string literal placed directly after the opening
  parenthesis. No variables, template interpolation, concatenation, rewording or translation: the checker parses
  the source text, and anything but a literal makes the step invisible (reported as missing).
- A step repeated verbatim in the scenario is repeated in the test too (occurrences are matched by count).
- A step whose state holds without any code (for example, an unauthorized user: no user is created) has a callback with
  only a comment that explains why there is nothing to do. An action or a check is never replaced by a comment (the only
  exception is a comparison of screenshots, see "Screenshots").
- No extra step components beyond the scenario steps.
- Outside the step components there are only declarations and computations (variables, test data). Actions,
  expectations, entity creation, `log` calls and anything else that writes to the report live only inside steps: a
  check of the HTML report steps (if the project has one) counts every top-level report event outside the steps as an
  extra "Unknown" step, and this is the most common real mistake. When a later step needs a value, assign it inside a
  step callback to a variable declared before it (see "Variables assigned inside steps").

## Variables assigned inside steps

A step callback is where an entity or a page comes into existence, but later steps and the plain code between
them need the value. Declare it with a definite assignment assertion directly above the step that assigns it:

```ts
let profilePage!: ProfilePage;

await When('The profile page of this user is opened', async () => {
  profilePage = await navigateToPage(ProfilePage, {language, user});
});

const {notificationSettings} = profilePage;
```

- The annotated type is the entity or page type itself (`let user!: User`, `let settingsPage!: SettingsPage`), never
  `| undefined`: `let createdUser: User | undefined` forces an `assertValueIsDefined` and an alias after every
  step, so a five-step test carries ten lines of plumbing the scenario never asked for.
- `assertValueIsDefined` stays for values that can genuinely be absent at runtime: an array element, an optional
  field of an API response, a `find` result. Step callbacks are awaited in order, so a variable assigned in a step
  is set before the next line reads it.
- Name the variable after the value (`user`, `order`, `profilePage`), without prefixes like `createdUser`.
- One `let` per value, immediately above its own step, not a block of declarations at the top of the test.
- Values that do not come from a step (language, amounts, anything computed from an assigned variable) stay
  `const` outside the callbacks.

## Locators in tests

Tests use page object APIs, not raw selectors.

- When a test needs a selector derived from an id or a locator parameter, extend the page object API (a method like
  `getTagSelectorByItemId(itemId, tagKey)` or a ready property) instead of filtering in the test.
- Use `findByTestId` inside page object properties and methods that build selectors from typed parameters.
- Use `.find(…)` or CSS and text selectors only for markup the app does not control and cannot mark with a locator.
- If the app renders the node, add or reuse its locator (document `locators`) and access it through a page object.
- Elements are found only by locators. No `parent()` (going up the DOM from an element), no composite CSS selectors,
  no search by tags, attributes or DOM structure: such selectors are hard to control and understand. If an element
  cannot be found unambiguously, add a locator to the application. Narrowing the search down from a marked parent
  (`parent.findByTestId(…)`) is the right tactic.
- `locator(…)` is called only in page objects: in properties (static selectors) or in methods like
  `getSomeSelector(params)` (dynamic selectors), whose parameters are just passed to the parameters of the locator.
  `findByTestId`, `filterByLocatorParameter` and `getTestId` are used only in page objects too.
- Do not use `.nth(…)` to pick one of several matches of an element that must be unique: the selector itself must be
  unambiguous. Playwright works in strict mode: an action (like a click) on a selector that matches more than one
  element fails, and this catches duplicated locators after app changes. Rows of a list are told apart by their
  locator parameters (see "Page object API design").
- Test code does not call `.nth(…)` at all: a test gets a row or an item through a page object method or a list of
  item page objects.
- Data of an element is read from its locator parameters with `getLocatorParameter(…)`, not with
  `getAttribute('data-…')` and not from its text. Check the concrete element that holds a value, not the text of a
  whole block.

## Stable assertions

Use expectations so that they keep automatic retry.

- Pass lazy page object values (selector properties) directly into `expect`.
- Do not `await` the checked value before `expect`: it disables the retry.
- Assert exact expected values when the test knows them; avoid weak checks like `notEql('2')` when the expected
  count is `2`.

## Screenshots

`toMatchScreenshot(id)` takes and compares screenshots only in a docker run (in CI): a screenshot depends on the
browser, fonts and rendering of the machine. In a local run (every run of the pipeline is local) no screenshot is
taken: the check passes without comparing if the screenshot storage of the project has the expected screenshot `id`,
and fails if the `id` is empty or the storage has no such screenshot. The id of a new expected screenshot appears only
after a run in CI. So:

- a `toMatchScreenshot` check that a test already has needs nothing from you: keep it with its id. If it fails locally
  with "Cannot read expected screenshot", the storage is not reachable from this machine: report it, do not change the
  check;
- never invent a screenshot id; change it only to the id that a run in CI reported for this check. Do not add a new
  `toMatchScreenshot` check: if the spec asks for a comparison of screenshots, leave in the callback of this step a
  comment that a human adds the comparison after a run in CI (next to the code of the rest of the step, if there is
  any), and name it in your report as this work for a human.

## Page routes

Page route classes build on the project base page route instead of re-implementing it.

- Do not reconstruct the path by hand (prepending the language, the base path, etc.): call `super.getPath()` and
  append only what is route-specific; for query params build a query string and return
  `` `${super.getPath()}${queryString}` ``.
- Model optional query and path params as a typed route params union, and emit only params that are present.
- In `isMatchUrl`, do not pass a possibly relative URL straight into `new URL(url)` (it throws on paths like
  `/en/profile/settings`): use a pathname-safe check or parse against a base origin.
- `assertUrlMatchRoute(urlOrPath, route)` (from `e2ed/actions`) checks that the full route URL contains the given
  URL or path. A document URL with query params that the route does not have fails it: build the expected route
  with the same query, or pass only the pathname.

## Checks

The scripts of the checks of the project, run from the project directory (the directory that contains `autotests`). In
the pipeline they are run only by `e2ed-ai script <aiRunId> <name> [arguments...]` (your brief or playbook says how);
outside it, directly, without any run of `e2ed-ai`:

- `node autotests/scripts/fastLint.mjs [files...]`: fast checks of the files (by default, of the changed files),
  with fixes that do not change the behavior of the code (`eslint --fix`, `prettier --write` and the like), the type
  check and `lint.mjs`. Run it after changing code.
- `node autotests/scripts/fullLint.mjs`: all checks as in CI; long: run it once at the end of the work (in the
  pipeline, only the orchestrator runs it).
- `node autotests/scripts/lint.mjs`: the specs and the tests agree (test identifiers, names, steps).
- `node autotests/scripts/generateTestStubs.mjs [--scenario-indexes "0, 1"] <spec>`: creates the test identifiers and
  the test stubs for the scenarios of the spec without them (with `--scenario-indexes`, only for the listed ones:
  indexes from 0, separated by commas and/or spaces; in the pipeline, only the orchestrator runs it). Never invent a
  test identifier.
