![e2ed logo](https://raw.githubusercontent.com/joomcode/e2ed/main/logo.svg)

# e2ed

[![NPM version][npm-image]][npm-url]
[![code style: prettier][prettier-image]][prettier-url]
[![TypeScript][typescript-image]][typescript-url]
[![Contributor Covenant][code-of-conduct-image]][code-of-conduct-url]
[![Conventional Commits][conventional-commits-image]][conventional-commits-url]
[![License MIT][license-image]][license-url]

E2E testing framework over [Playwright](https://playwright.dev/).

`e2ed` is designed to quickly parallel run a large number of independent atomic tests
(or others tasks) in an arbitrary browser inside a docker container.
Tests are written in TypeScript, using explicit dependencies and the concept of page objects.
After the run, a detailed HTML report and a summary lite report in JSON format are generated.

`e2ed` also includes an [AI pipeline](#ai-pipeline) that writes autotests by Gherkin specs in Claude Code or
Codex.

## Contents

- [Adding e2ed to a project](#adding-e2ed-to-a-project)
  - [Install](#install)
  - [Initialize](#initialize)
  - [Add to TypeScript config](#add-to-typescript-config)
  - [Re-map imports](#re-map-imports)
- [Usage](#usage)
  - [Pack](#pack)
  - [Run local](#run-local)
  - [Run in docker](#run-in-docker)
  - [Personal local pack for development](#personal-local-pack-for-development)
  - [How to debug tests](#how-to-debug-tests)
  - [Mocks](#mocks)
  - [Basic fields of pack config](#basic-fields-of-pack-config)
  - [Project settings](#project-settings)
  - [Environment variables](#environment-variables)
- [AI pipeline](#ai-pipeline)
  - [Quick start](#quick-start)
  - [How it works](#how-it-works)
  - [Requirements](#requirements)
  - [Install the pipeline](#install-the-pipeline)
  - [Run](#run)
  - [Rights in Codex](#rights-in-codex)
  - [Run directory](#run-directory)
  - [Journal](#journal)
  - [Metrics](#metrics)
  - [Data and privacy](#data-and-privacy)
  - [Connecting a project](#connecting-a-project)
  - [Customization](#customization)
  - [Outside the pipeline](#outside-the-pipeline)
  - [Several working copies](#several-working-copies)
  - [Command `e2ed-ai`](#command-e2ed-ai)
  - [Troubleshooting](#troubleshooting)
  - [Limitations](#limitations)
- [License](#license)

## Adding e2ed to a project

Prerequisites: [node](https://nodejs.org/en/) >=22,
[TypeScript](https://www.typescriptlang.org/) >=5.

All commands below are run from the root directory of the project.

### Install

Install the latest version of `e2ed` in devDependencies with the exact version:

```sh
npm install e2ed --save-dev --save-exact
```

Install [Playwright](https://playwright.dev/) [browsers](https://playwright.dev/docs/browsers)
(only `Chromium` for now):

```sh
npx e2ed-install-browsers
```

### Initialize

Initialize `e2ed` in the project; this will add an `autotests` directory
with working sample tests and pageObject-s to the project:

```sh
npx e2ed-init
```

All the code related to `e2ed` will be in the `autotests` directory in the root of the project.

### Add to TypeScript config

[Add](tsconfig.json#L36) the `autotests` directory in field `include` of the project's `tsconfig.json`
in the form `"./autotests/**/*.ts"`, to make type checking work in the tests code:

```json
  "include": [
    "./autotests/**/*.ts",
    "..."
  ],
```

### Re-map imports

Also [add](tsconfig.json#L21-L24) the re-map of imports from the `autotests` directory in field `paths`
of the project's `tsconfig.json`, to use bare imports from the `autotests` directory
(`import {...} from 'autotests/...';`):

```json
  "paths": {
    "autotests": ["./autotests/index.ts"],
    "autotests/*": ["./autotests/*"]
  },
```

It is assumed here that the `baseUrl` field is not specified in the project's `tsconfig.json`,
or that the `baseUrl` is specified as `"baseUrl": "."`.

If, for example, `baseUrl` is equal to `./src`, then it will be necessary
to correct the path to `autotests` directory accordingly:

```json
  "paths": {
    "autotests": ["../autotests/index.ts"],
    "autotests/*": ["../autotests/*"]
  },
```

After that you can run pack with tests in the project locally (sample tests are run on `bing.com`):

```sh
E2ED_ORIGIN=https://bing.com npx e2ed ./autotests/packs/allTests.ts
```

Now you can edit tests, pageObject-s and other files in the `autotests` directory as you need.

## Usage

### Pack

`e2ed` always runs packs of tests (or tasks), one pack at a time.
A [pack](autotests/packs/allTests.ts) is a set of tests (tasks) with their run config,
described in one file. `e2ed` takes one mandatory argument — the path
to the pack (absolute or relative to the current directory,
which should be the root directory of the project).

Packs are usually stored in the `autotests/packs` directory.

### Run local

To run pack with tests locally for `https://bing.com`:

```sh
E2ED_ORIGIN=https://bing.com npx e2ed ./autotests/packs/allTests.ts
```

For convenience, you can add a command to run concrete pack in the `scripts` field
of the `package.json`:

```json
  "scripts": {
    "e2ed:allTests": "e2ed ./autotests/packs/allTests.ts",
    "..."
  },
```

After that, you can run the pack like this:

```sh
E2ED_ORIGIN=https://bing.com npm run e2ed:allTests
```

Also, when running locally, you can pass additional
command-line arguments, such as the path to a specific test file from a pack, to run just that test:

```sh
E2ED_ORIGIN=https://bing.com npm run e2ed:allTests ./autotests/tests/main/exists.ts
```

### Run in docker

You can download the latest `e2ed` docker image from https://hub.docker.com/r/e2edhub/e2ed:

```sh
docker pull e2edhub/e2ed
```

And run tests for `https://bing.com` in docker container:

```sh
E2ED_ORIGIN=https://bing.com ./autotests/bin/runDocker.sh ./autotests/packs/allTests.ts
```

For convenience, you can add a command to run concrete pack in docker in the `scripts` field
of the `package.json`:

```json
  "scripts": {
    "e2ed:docker:allTests": "./autotests/bin/runDocker.sh ./autotests/packs/allTests.ts",
    "..."
  },
```

After that, you can run the pack in docker like this:

```sh
E2ED_ORIGIN=https://bing.com npm run e2ed:docker:allTests
```

### Personal local pack for development

You can add your local pack with custom settings for developing tests
that will not be stored in the repository, under the name `local.ts` in directory `autotests/packs`
(it's already [listed](autotests/.gitignore#L1) in `.gitignore`).

This pack might look like this:

```ts
import {pack as allTestsPack} from './allTests';

import type {Pack} from 'autotests/configurator';

/**
 * Pack from .gitignore for local development.
 */
export const pack: Pack = {
  ...allTestsPack,
  testIdleTimeout: 10_000,
};
```

The `npx e2ed-init` command is already creating such a file as an example.

### How to debug tests

For debugging tests, the local run of the pack is intended.

For example, you can use the `pause` action from `e2ed/actions` in the test code:

```ts
await pause();
```

When calling the `pause` action, `e2ed` will stop the test execution and enter
the debug-mode.

After debugging is complete, remember to remove the call of the `pause` action.

[pause](https://playwright.dev/docs/api/class-page#page-pause) is a function of the `Playwright` itself.

In addition, you can set any non-empty value to the `E2ED_DEBUG` environment variable,
which will also run `e2ed` in debug mode. If this variable has the form `inspect-brk:9229`,
then additionally `nodejs` debugging is started on port `9229` (via `--inspect-brk=9229`):

```sh
E2ED_DEBUG=true npm run e2ed:allTests ./autotests/tests/main/exists.ts
```

```sh
E2ED_DEBUG=inspect-brk:8230 npm run e2ed:allTests ./autotests/tests/main/exists.ts
```

`E2ED_DEBUG` also works for run in docker, and allows you to connect a debugger
to the `e2ed` running in docker container.

When developing a test, you can run it in [UI-mode](https://playwright.dev/docs/test-ui-mode)
by passing the `--ui` parameter (for local run only):

```sh
npm run e2ed:allTests ./autotests/tests/main/exists.ts -- --ui
```

As a result, `Playwright` will launch its [UI-mode](https://playwright.dev/docs/test-ui-mode),
allowing you to quickly rerun tests and see errors.

### Mocks

`mockApiRoute` and `mockWebSocketRoute` (from `e2ed/actions`) mock requests at the level of the whole test:
the mock is registered on the browser context (via `browserContext.route` and `browserContext.routeWebSocket`),
so it applies to all pages of the test (including tabs opened during the test, and requests of service workers in Chromium)
and remains active after switching between tabs, until `unmockApiRoute`/`unmockWebSocketRoute` is called or the test ends.

Routes registered directly on the page (via `page.route`) take precedence over these mocks:
such a route can override a mock for its page, and if it calls `route.fallback()`, the request goes on to the mock.

If "full mocks" are applied to the test (see the `fullMocks` field of pack config), `mockApiRoute` does nothing.

### Basic fields of pack config

The [pack](autotests/packs/allTests.ts) is a single `ts` file
that exports the pack's config under the name `pack`.

Here are the basic fields of the pack config.

`addLogsWithTags: readonly LogTag[]`: array of additional log tags. Logs with a specific tag
(in `logTag` field) will be added only if their tag is specified in this array.

`browserFlags: string[]`: array of browser flags, like `--disable-dev-shm-usage`,
with which the browser is launched to run tests.

`browserName: BrowserName`: browser name (one of `chromium`, `firefox`, `webkit`).

`concurrency: number`: the number of browser windows in which tests will run in parallel.

`customPackProperties: CustomPackProperties`: a custom set of fields defined within the project.
These fields allow, for example, to customize the behavior of hooks for different packs.

`deviceScaleFactor: number`: device scale factor (aka `window.devicePixelRatio`).

`doAfterPack: ((liteReport: LiteReport) => CustomReportProperties | undefined)[]`:
an array of functions that will be executed, in order, after the pack completes.
The functions accept a lite report object, and can return custom report properties,
which in this case will be included in the lite report.
Each function can thus access the results of the previous function.
If a function throws, the next functions are not run, the message of the error (with the name of the function)
is added to the errors of the run in the reports, and e2ed exits with code `HasErrorsInDoAfterPackFunctions`.

`doBeforePack: ((startInfo: StartInfo) => FullPackConfig | undefined)[]`:
an array of functions that will be executed, in order, before the pack starts.
The functions accept a start info object, and can return new full pack config,
which in this case will be included in the start info object, and will be used for running pack.
Each function can thus access the results of the previous function.
If a function throws, the tests are not run, the message of the error (with the name of the function)
is added to the errors of the run in the reports, and e2ed exits with code `HasErrorsInDoBeforePackFunctions`.

`enableCsp: boolean`: enables Content-Security-Policy checks in browser.
This parameter can be overridden in the test-specific options.

`enableHeadlessMode: boolean`: enables headless mode (if browser supports such mode).

`enableMobileDeviceMode: boolean`: enables Chromium [mobile device mode](https://developer.chrome.com/docs/devtools/device-mode).

`enableTouchEventEmulation: boolean`: enables touch event emulation.
If `true`, page fires `touch` events when test interact with the page (instead of `click` events).

`filterTestsIntoPack: (testStaticOptions: TestStaticOptions<TestMeta>) => boolean`: this function
filters tests (tasks) by their static options —
only those tests for which the function returned `true` get into the pack.

`fullMocks: FullMocks | null`: functions that specify the "full mocks" functionality.

`getTestNamePrefixInUiMode: (testOptions: TestOptions<TestMeta>) => string`: get prefix for test name in UI mode by test options.

`liteReportFileName: string | null`: the name of the file under which, after running the tests,
the lite JSON report will be saved in the `autotests/reports` directory, for example, `lite-report.json`.
If `null`, the lite report will not be saved.

`logFileName: string | null`: the name of the file under which, after running the tests,
the pack logs will be saved in the `autotests/reports` directory, for example, `pack-logs.log`.
If `null`, the log will not be saved.

`mapBackendResponseErrorToLog: (response: Response) => Payload | undefined`: maps responses
with errors from the backend to "red" logs (as errors) during the test.
It is assumed that the function will select responses with statuse codes
of 400 and higher (client and server errors).
Backend responses with errors are accumulated in separate "red" log step (with `logEventStatus: 'failed'`).
Log the `responseBody` field carefully, as the body of backend response can be very large.
If the function returns `undefined`, the response is not logged (skipped).

`mapBackendResponseToLog: (response: Response) => Payload | undefined`: maps responses
from the backend to logs during the test.
Backend responses received during a certain test step are accumulated
in an array in the `backendResponses` field of the log of this step.
Log the `responseBody` field carefully, as the body of backend response can be very large.
If the function returns `undefined`, the response is not logged (skipped).

`mapLogPayloadInConsole: (message: string, payload: LogPayload | undefined, logEventType?: LogEventType)
=> LogPayload | 'skipLog' | undefined`: maps log payload for logging in console to clarify,
shorten or skip a console log entry.
If the mapping returns `'skipLog'`, the log entry is skipped.
If the mapping returns `undefined`, the log entry is not skipped, but is printed with an empty payload.

`mapLogPayloadInLogFile: (message: string, payload: LogPayload | undefined, logEventType?: LogEventType)
=> LogPayload | 'skipLog' | undefined`: maps log payload for logging in file to clarify,
shorten or skip a file log entry.
If the mapping returns `'skipLog'`, the log entry is skipped.
If the mapping returns `undefined`, the log entry is not skipped, but is printed with an empty payload.

`mapLogPayloadInReport: (message: string, payload: LogPayload | undefined, logEventType?: LogEventType)
=> LogPayload | null | undefined`: maps log payload for logging step in HTML report and lite report to clarify,
shorten or skip a report step.
If the mapping returns `null`, the step is skipped.
If the mapping returns `undefined`, the log entry is not skipped, but is printed with an empty payload.

`matchScreenshot: MatchScreenshot`: functions that describe the `toMatchScreenshot` assert (in `expect`).

`maxRetriesCountInDocker: number`: the maximum number of retries to run a test with the command
`your-project/autotests/bin/runDocker.sh` (until the test passes).
For example, if it is equal to three, the test will be run no more than three times.

`navigationTimeout: number`: default timeout for navigation to url
(`navigateToUrl`, `setHeadersAndNavigateToUrl` actions) in milliseconds.

`overriddenConfigFields: PlaywrightTestConfig | null`: if not `null`, then this value will override
fields of internal `Playwright` config.

`packTimeout: number`: timeout (in millisecond) for the entire pack of tests (tasks).
If the test pack takes longer than this timeout, the pack will fail with the appropriate error.

`pathToScreenshotsDirectoryForReport: string | null`: path to the directory where screenshots
will be stored for displaying them in the HTML report.
This path must be either relative (from the HTML report file) or absolute (i.e. with http/https protocol).
The screenshot directory should be served by the web server with appropriate headers,
like a normal static directory. The `autotests/reports/screenshots` directory from the project
should be copied to this directory after the pack is completed,
and then screenshots from this directory will be displayed in the HTML report.
If `null`, screenshots will not be displayed in the HTML report.

`regroupSteps: (steps: readonly LogEvent[]) => readonly LogEvent[]`: a function that regroups the tree of test steps
in the HTML report.
This way, you can leave only the important test steps (actions, checks) at the top level,
while hiding minor technical steps at deeper levels of the tree
(they will be visible in the report if you explicitly expand them).

`reportFileName: string | null`: the name of the file under which, after running the tests,
the HTML report will be saved in the `autotests/reports` directory, for example, `report.html`.
Also this name is used as the title of the report page.
If `null`, the report will not be saved.

`skipTests: SkipTests`: this setting allows you to describe a set of skipped tests in a custom form.
You can define the `SkipTests` type and `skipTests` processing rules in the hook `autotests/hooks/isTestSkipped.ts`.

`takeFullPageScreenshotOnError: boolean`: if `true`, then takes a screenshot of the full page
(not just the viewport) at the time of the test error, for display in the HTML report.
This parameter can be overridden in the test-specific options.

`takeViewportScreenshotOnError: boolean`: if `true`, then takes a screenshot of the page viewport
at the time of the test error, for display in the HTML report.
This parameter can be overridden in the test-specific options.

`testFileGlobs: readonly string[]`: an array of globs with pack test (task) files.
`fs.glob` from `nodejs` is used for matching globs.

`testIdleTimeout: number`: timeout (in milliseconds) for each individual test step.
If the test step (interval between two `log` function calls) takes longer than this timeout,
the test fails and rerun on the next retry.
This parameter can be overridden in the test-specific options.

`testTimeout: number`: timeout (in milliseconds) for each individual test run.
If the test run takes longer than this timeout, the test fails and rerun on the next retry.
This parameter can be overridden in the test-specific options.

`userAgent: string`: `userAgent` string of browser (device) in tests.
This parameter can be overridden in the test-specific options.

`viewportHeight: number`: height of viewport of page in pixels.
This parameter can be overridden in the test-specific options.

`viewportWidth: number`: width of viewport of page in pixels.
This parameter can be overridden in the test-specific options.

`waitBeforeRetry: (options: Options) => number`: returns how many milliseconds `e2ed`
should wait before running test (for retries).

`waitForAllRequestsComplete.maxIntervalBetweenRequestsInMs: number`: default maximum interval
(in milliseconds) between requests for `waitForAllRequestsComplete` function.
If there are no new requests for more than this interval, then the promise
returned by the `waitForAllRequestsComplete` function will be successfully resolved.

`waitForAllRequestsComplete.timeout: number`: default timeout (in milliseconds) for `waitForAllRequestsComplete` function.
If the wait is longer than this timeout, then the promise
returned by the `waitForAllRequestsComplete` function will be rejected.

`waitForInterfaceStabilization.stabilizationInterval: number`: default stabilization interval for `waitForInterfaceStabilization` function.

`waitForInterfaceStabilization.timeout: number`: default timeout (in milliseconds) for `waitForInterfaceStabilization` function.
If the wait is longer than this timeout, then the promise
returned by the `waitForInterfaceStabilization` function will be rejected.

`waitForRequestTimeout: number`: default timeout (in milliseconds) for `waitForRequest`/`waitForRequestToRoute` functions.
If the wait is longer than this timeout, then the promise returned by the `waitForRequest`/`waitForRequestToRoute` function will be rejected.

`waitForResponseTimeout: number`: default timeout (in milliseconds) for `waitForResponse`/`waitForResponseToRoute` functions.
If the wait is longer than this timeout, then the promise returned by the `waitForResponse`/`waitForResponseToRoute` function will be rejected.

### Project settings

General static project settings are stored in file `./autotests/projectSettings.json`. They apply to all project packs.

`allTestFileGlobs: string`: an array of globs covering all project test files across all packs
(used to generate a code report).

`dockerImage: string | null`: the name of the docker image where the tests will run.
The image must be based on the `e2ed` base image.

`pathToTsConfigFromRoot: string`: the path to TypeScript config file of the project
from the root directory of the project. The project should have one common TypeScript config
for both the application code and the autotest code.

`stepTokens: Partial<Record<StepKind, string>> | null`: regular expressions (as strings) by which the code report
finds steps in test files, by kind of Gherkin step (`Given`, `When`, `Then`, `And`, `But`, `*`),
for example, `"Given": "^[ \t]*await Given\\("`. The steps found in a test are compared with the steps of its scenario.
Steps of kinds not listed here are not searched for in tests; if `null`, no steps are searched for.

`testIdentifierKey: Record<string, string>`: an object with a single field that serves as the test identifier key in the test `meta`.
If the project does not use such a key, leave the object empty.

### Environment variables

You can pass the following optional environment variables to the `e2ed` process in any standard way:

`E2ED_ORIGIN`: origin-part of the url (`protocol` + `host`) on which the tests will be run. For example, `https://bing.com`.

`E2ED_DEBUG`: run `e2ed` in debug mode if this variable is not empty. If this variable has the form `inspect-brk:9229`,
then `nodejs` debugging is started on port `9229` (via `--inspect-brk=9229`).

`E2ED_EXPLORE`: run `e2ed` in explore mode if this variable is not empty (for local run only).
In this mode, the timeouts of the pack and of tests (`packTimeout`, `testTimeout`, `testIdleTimeout`) are disabled
(other timeouts, of steps with their own timeout, waits, navigation, actions and assertions, work as usual),
and after each test (passed or not; after a failed test, the browser shows the page at the moment of the error)
its browser remains open and is bound under the name `<E2ED_EXPLORE>-<runId>` (via `browser.bind`),
so you can connect to it, for example, with `playwright-cli attach <name>`.
The test ends when its page is closed (for example, by `playwright-cli tab-close`),
or `e2ed` is stopped by a signal (`SIGINT`, `SIGTERM`, etc.).

`E2ED_EXPLORE_STOP_BEFORE_STEP`: name of a step (for explore mode only). Each test is stopped before its first step with
this name (a step of a scenario or any nested step): the test run fails with the error `Test stopped before step …`, and
its browser remains open in this state. Names are compared without quotes and backslashes, and with single spaces.

`E2ED_TERMINATION_SIGNAL`: the termination signal received by the `e2ed` process (if any).
Typically this value is `'SIGUSR1'`.

`E2ED_TIMEOUT_FOR_GRACEFUL_SHUTDOWN_IN_SECONDS`: default timeout for "graceful shutdown" of `e2ed` process (in seconds).
If the variable is not set, the default value of `16` is used.

## AI pipeline

`e2ed` includes an AI pipeline that writes e2ed autotests by Gherkin specs (`.feature` files): it takes one spec and
gives green tests that passed a review, with all supporting code (page objects, routes, API wrappers, entity
helpers, locators in the application code), ready for a pull request. The pipeline runs in Claude Code or in Codex
and gets all its instructions from `e2ed` of the project, so it is updated together with `e2ed`.

### Quick start

1. Connect the project to the pipeline once (see [Connecting a project](#connecting-a-project)): a project initialized
   by `npx e2ed-init` already has the pack `autotests/packs/ai.ts` and an empty script `processJournal.mjs`;
   the project adds the other scripts.
2. Install the pipeline on the computer once: `npx e2ed-install-ai`.
3. Run `/e2ed-ai autotests/specs/<name>.feature` in Claude Code or `$e2ed-ai autotests/specs/<name>.feature` in Codex.
4. Answer the questions of the pipeline, if it asks any. At the end, read its report, review the changes and commit
   them yourself.

### How it works

The pipeline is a playbook for the main agent of the session (the orchestrator) and two subagents: the implementer
writes code (one layer of supporting code or one test file per task), the reviewer checks the tests against the spec.

The playbook has 14 phases, `F0`–`F13`; here they are grouped into 9 stages (the phases of each stage are in
parentheses):

1. **Start** (`F0`). A run of the pipeline gets an identifier `aiRunId` and a run directory
   `autotests/reports/ai/<aiRunId>/`; the pipeline starts a dev stand of the application for tests and records the
   baseline of the project checks.
2. **Check of the spec** (`F1` read the spec, `F2` check it against the code and make the inventory of the setup
   parts). The pipeline reads the spec with its comments and checks statically that the application and the backend
   can do what each scenario says (code of the application, the backend, the existing tests); then it lists what
   exists and what has to be added for the setup of the tests.
3. **Test stubs** (`F3`). A project script creates test identifiers (for example, cases in the test management
   system), test files with the exact steps of the scenarios, and adds the identifier tags to the spec: the only change
   of the spec in the whole pipeline.
4. **Setup parts** (`F4` the boundary between the setup part and the action part of each test, `F5` supporting code,
   `F6` the setup parts of the tests). Supporting code by layers (locators, API wrappers and routes, entity helpers and
   actions, page objects), then the setup part of each test (test data, configuration, opening the first page).
5. **Exploring** (`F7`). First the setup parts of all tests are run and fixed until all of them pass. Then the tests run
   in explore mode: after the setup part, the browser of each test stays open, and the orchestrator goes through the
   rest of the scenario by hand, in the very browser of the test (its user, data, configuration and mocks), collecting
   the real DOM, texts, URLs and requests.
6. **Action parts** (`F8` the inventory of the action parts, `F9` supporting code, `F10` the action parts of the
   tests). Supporting code and the actions and checks of the tests, by the facts from exploring.
7. **Test run, as in CI** (`F11`). All tests of the spec in one run, until all of them pass; failures are diagnosed by
   the reports, screenshots, Playwright traces and the dev stand log.
8. **Review** (`F12`). The reviewer checks every step of every scenario and the quality of the code; rounds of fixes,
   test runs and full reviews repeat until a review has no findings. The orchestrator may reject a finding only with
   hard evidence; the rejected findings go to the final report.
9. **Finish** (`F13`). The full checks of the project (as in CI), a final run of all tests on the final code, the dev
   stand is stopped, and the human gets a report.

The pipeline stops only to ask a human, when nobody else can answer: on the first run in the project (where the useful
local resources are), when the [journal](#journal) of the run cannot be processed, when the project has uncommitted
changes at the start of the run, when the dev stand cannot start (for example, its port is busy), when the spec is
invalid, contradicts the application or there is no way to create the test data, when exploring shows that the scenario
cannot work at all (the page or the feature does not exist), when a needed piece of code is impossible, when it is stuck
or its budget of test runs is spent. The human answers how to go on (fixes the spec or the environment, gives a hint or
more test runs, excludes some scenarios from the run) or ends the run.

Ground rules of the pipeline:

- The spec is read-only (except the identifier tags added by the project script).
- Git is read-only: the pipeline changes only files of the working copy; a human reviews and commits the result.
- Other tests are not affected: existing shared code changes only when the scenarios need it, preferably by adding;
  every such change is listed in the final report with the tests that use it (the pipeline does not run them: CI
  does).
- No check is weakened to get a green run: no removed or softened assertions, blind waits, longer timeouts or skips.
- A budget of test runs (16 by default) and a stuck detector (two attempts to fix with the same error): the pipeline
  stops and asks a human, with a full description of the situation, instead of endless iterations.

### Requirements

- Claude Code or Codex (the CLI, the desktop application or an IDE extension). Codex needs more rights than its sandbox
  gives by default (see [Rights in Codex](#rights-in-codex)).
- `e2ed` in the project, of the same version as this README or later, with the browsers of Playwright
  (`npx e2ed-install-browsers`); the tests run locally, not in docker.
- A project connected to the pipeline (see [Connecting a project](#connecting-a-project)): the pack
  `autotests/packs/ai.ts` and six project scripts.
- A package manager with `node_modules` (npm, pnpm, Yarn with `node_modules`): the pipeline finds `e2ed` by the
  standard resolution of Node modules from the directory of the spec, so Yarn Plug'n'Play is not supported.

### Install the pipeline

Install the pipeline once on the computer, from any project with `e2ed`:

```sh
npx e2ed-install-ai
```

It always installs the pipeline both for Claude Code and for Codex, whichever of them you use:

- the skill `e2ed-ai`: the pipeline itself;
- the skill `e2ed-locators`: the rules of placing locators in the application code, for any work with locators,
  not only in the pipeline;
- the agents `e2ed-ai-implementer` and `e2ed-ai-reviewer`: the subagents of the pipeline.

|             | Skills                                                    | Agents                                                   |
| ----------- | --------------------------------------------------------- | -------------------------------------------------------- |
| Claude Code | `skills` of `CLAUDE_CONFIG_DIR` (by default, `~/.claude`) | `agents/*.md` of the same directory                      |
| Codex       | `~/.agents/skills`                                        | `agents/*.toml` of `CODEX_HOME` (by default, `~/.codex`) |

These files are only stable pointers: each of them runs `e2ed-ai doc <document>` from the directory of the spec (or
of the project), so all instructions are taken from `e2ed` of the project in which they work. After updating `e2ed`
there is no need to reinstall, and one installation serves all projects of the computer, each with its own version of
`e2ed`. A repeated installation (from any project) overwrites the same files. The list of all installed files (for
both), the version of `e2ed` and the time of installation are in `skills/e2ed-ai/install.json` of the configuration
directory of Claude Code; to uninstall, delete these files.
`npx e2ed-install-ai --help` prints help and installs nothing.

### Run

Start with a clean working copy: commit or remove the changes of the project first (the spec itself may be not
committed). Otherwise the pipeline asks what to do with them, since its checks fix all changed files, and its changes
would be mixed with yours.

Run the skill with the path to the spec, in Claude Code:

```text
/e2ed-ai autotests/specs/search.feature
```

in Codex:

```text
$e2ed-ai autotests/specs/search.feature
```

In Claude Code you can also ask in words ("write autotests by the spec …"): it runs the skill itself. In Codex, name the
skill as above: its model may not find the skill by a request in words. The path is relative to the current directory of
the session or absolute; the session may be started anywhere, the pipeline works in the project of the spec.

- On the first run in a project, the pipeline asks where the useful local resources are (for example, a local copy
  of the backend repository) and whatever the project additions ask, and writes the answers to the local additions
  `autotests/ai/e2ed-ai.local.md`.
- When the pipeline asks a question, the run waits for the answer (status `waitingForAnswer`); the dev stand keeps
  running. Answer how to go on, and the run continues from the same phase; for example, if the budget of test runs is
  spent, give it more runs ("continue, 10 more runs").
- To end a run early, say so explicitly: the pipeline stops the dev stand, sets the final status `stopped` and reports
  what is done and what is not. Such a run, like a finished one (`finished`), cannot be continued.
- An unfinished run (interrupted, for example by closing the session, or waiting for an answer) is continued by running
  the pipeline again for the same spec: `/e2ed-ai <spec>` (`$e2ed-ai <spec>` in Codex) continues the last unfinished run
  of this spec from its phase, by its state. To start a new run instead, ask for it: `/e2ed-ai <spec> --new`
  (`$e2ed-ai <spec> --new`).
- At the end the pipeline reports: the tests and their status, the changed files, the questions and the answers, the
  assumptions and deviations from the spec, the rejected findings of the review, the excluded scenarios, what was not
  done and why, the changes of shared code and the tests that use it, places that use Playwright directly (what `e2ed`
  lacked), noticed problems of other code, and the run directory. Nothing is committed.

The dev stand and the browsers of the pipeline are background processes of the session: the pipeline stops them at
the end, and they stop themselves when the session ends (within several seconds after that).

### Rights in Codex

By default, Codex runs commands in a sandbox (`workspace-write`), and the pipeline cannot work in it: there is no
network and no ports on `localhost` (so no dev stand), Chromium does not start, and only the opened directory and the
temporary directories are writable. Access to the network is not enough: exploring by `playwright-cli` writes to the cache
of Playwright in the home directory, and the project scripts may write outside the opened directory (for example,
install the dependencies of a monorepo).

So run the pipeline with full access, or approve its commands to run outside the sandbox. The subagents get the rights
of the session.

### Run directory

All artifacts of a run are in `autotests/reports/ai/<aiRunId>/` (`aiRunId` is `YYYY-MM-DD-xxxxxxxx`), which is under
`autotests/reports` and so not committed; the pipeline deletes nothing:

- `state.json`: the state of the run (phase, status, test files, baselines, questions and answers, notes); the run is
  continued from it alone;
- `events.jsonl`: the journal of the run (see [Journal](#journal));
- `journalProcessing.json` and `journalProcessing.log`: the result and the output of the last run of the project script
  `processJournal.mjs`;
- `report.md`: the final report of the pipeline;
- `starts/<number>/`: the conditions of each start of the run (usually there is only one; a run continued later has
  more): `environment.json` (the commit and the branch, versions, the computer, the agent, the variables `E2ED_…`), the
  spec, all documents of the pipeline with their additions, and `changes.patch`, if the project already had uncommitted
  changes;
- `result.patch`: all changes of the project made since the first start of the run, also the ones that a human has
  committed during the run, with new files and images (for `git apply` to the commit of the first start); it is rewritten
  when the phase or the status of the run changes. If that commit is not in the history of the branch any more (for
  example, after a rebase), only the changes that are not committed are saved, and the journal has the event
  `dataNotCollected`;
- `patches/<number>-<phase>.patch`: the changes made during one phase only (since the end of the previous one), without
  the content of images: they show, for example, what was changed after the review. A phase without changes has no patch;
- `patchesData/`: data of `git` that `e2ed` needs for the next patch (they are not needed to read the journal);
- `metrics.json` and `metrics.md`: the metrics of the run (see [Metrics](#metrics));
- `transcripts/<session>/`: the transcripts of the agent that worked on the run, compressed by gzip (see
  [Journal](#journal)): `main.jsonl.gz` and, in Claude Code, `subagents/` (the implementers and the reviewers) and
  `tool-results/` (big results of tools); `transcripts/collected.json` describes the collected files;
- `devStand.log` and `devStand.json`: the output of the dev stand, its address and processes;
- `tests-<number>/`: each test run: the full output of `e2ed`, the HTML report, the lite report, the pack logs,
  screenshots, and the Playwright trace and error context of each failed test;
- `scripts/`: the full output of each run of a project script by `e2ed-ai script`;
- `inventory-*.md`, `explore-*.md`: notes of the inventory and of exploring;
- `values/`: values of the fields of the state, passed to `e2ed-ai state` by files;
- `.playwright-cli/`: snapshots of the pages taken while exploring.

### Journal

The journal shows how a run went: by the journals of real runs the pipeline and its instructions are improved. It is the
file `events.jsonl` in the run directory: one JSON object per line, append only. Each event has `time` (ISO, UTC),
`event` (its name), `phase` (the phase of the pipeline, if it is set), `agentSessionId` (the session of Claude Code or
Codex that ran the command, if any) and its own data:

| Event                                                   | What it means                                                                                                                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runStarted`, `runContinued`                            | `e2ed-ai start`: a new run, or the continuation of an unfinished one                                                                                                                                                                                          |
| `commandStarted`, `commandEnded`                        | each command `e2ed-ai` (except `start`) with its arguments; at the end, `exitCode`, `durationInMs` and `error`                                                                                                                                                |
| `stateChanged`                                          | a change of one field of the state: `action`, `field`, `value` (for `append`, the added item), for `phase` and `status` also `previousValue`; `observations` are the notes of the orchestrator about the work of the pipeline                                 |
| `testsRunStarted`, `testsRunEnded`                      | one run of `e2ed`: test files, mode, variables; at the start, also the hash of the changed code; at the end, the result, the duration, the time to the start of the first test, the summary with errors and each test with its duration and openings of pages |
| `devStandLine`                                          | a line `[devStand] …` of the dev stand (start, readiness, repair, stop)                                                                                                                                                                                       |
| `dataNotCollected`                                      | a part of the data for the journal was not saved (`data`, `error`), for example a patch, when there is no `git`, or a transcript                                                                                                                              |
| `journalProcessingFailed`, `journalProcessingRecovered` | the project script `processJournal.mjs` began to fail, or works again                                                                                                                                                                                         |

The types `AiJournalEvent` (a line of `events.jsonl`) and `AiState` (the content of `state.json`) are exported from
`e2ed/types`: for example, in the project script, `@type {import('e2ed/types').AiJournalEvent}`.

The commands `doc` and `help` have no `aiRunId`, so they are written to the unfinished run of the pipeline on which the
same session works (if there is one).

The events show what was done, and the transcripts show why: the reasoning of the agent, all its commands and tokens.
Claude Code and Codex write the transcripts of their sessions to files on this computer; `e2ed` copies them to
`transcripts/` of the run at its start, after each phase, change of the status and run of tests, and when the dev stand
stops. Only the part about the run is copied: from the message of the human that started it (or continued it in a new
session) until the end of the run. In Codex, each subagent has its own session.

A run outside the pipeline has the same journal, without the transcripts. `e2ed` only writes the journal to the run
directory. What to do with it is decided by the project, in its script `autotests/scripts/processJournal.mjs <aiRunId>`:
for example, it may copy the run directory to a storage of the company, or do nothing. `e2ed` runs it in the background
after new events of a run of the pipeline (not outside it): one run for several events, never two at once, at most 5
minutes each. If it fails, the commands `e2ed-ai` print a line `[journal] …` to stderr, and it is run again after the
next event.

The pipeline waits for this script twice, at the start of a run (`e2ed-ai start <spec>`) and at its end
(`e2ed-ai state <aiRunId> set status finished` or `stopped`), so that the journal of every run is processed in full.
Each of these commands waits up to 100 seconds; a longer script goes on in the background, and the repeated command waits
for it again. If the script fails and the pipeline cannot remove the cause (for example, there is no access to the
storage), it asks a human: at the start, before any work; at the end, together with the report. So the script must do all
its work before it exits, exit with a nonzero code if a part of the work is not done, and say in its output what is
wrong; what to do then is described in the project additions to the document `e2ed-ai`.

### Metrics

By the metrics you can compare runs of the pipeline and find where the time and the tokens go. `e2ed` calculates them
itself, in the background, from the journal, the patches and the transcripts: at the start of a run, after each phase,
change of the status and run of tests, and at the end. They are written to the run directory: `metrics.json` has all of
them, `metrics.md` has the main ones in short tables, for reading. Until the run ends, they are not final
(`run.isEnded`).

| Section of `metrics.json` | What is in it                                                                                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run`                     | the run, its spec and status, versions of `e2ed` and Playwright                                                                                                                               |
| `time`                    | the total time and the time of each visit of each phase; waiting for answers of a human and pauses between sessions are counted separately from the work                                      |
| `testsRuns`               | runs of `e2ed`: their number, mode, duration and results, failures in a row, runs without changes of the code since the previous one                                                          |
| `tests`                   | each test: its scenario, last status, number of runs and failures, durations (not in explore mode)                                                                                            |
| `pages`                   | openings of each page in tests, the slowest first: the first opening separately from the next ones, the time of the request itself, failures                                                  |
| `devStand`                | starts of the dev stand, time to readiness, failed attempts, repairs, unexpected exits                                                                                                        |
| `commands`                | calls of the commands `e2ed-ai` and of the project scripts: number, duration, failures                                                                                                        |
| `changes`                 | files and lines changed in the whole run, in each phase and since the start of the review                                                                                                     |
| `quality`                 | questions to a human, observations, rejected findings, excluded scenarios, data that was not collected                                                                                        |
| `agents`                  | the orchestrator and each subagent: time, tokens, calls of tools (failed and not allowed), compactions of the context; tokens by roles, phases and models; the number of runs of the reviewer |

The project may add its own metrics: `metrics.md` is written before the project script `processJournal.mjs` is run, and
this script adds its sections to it. For example, `e2ed` does not know how long the pages were compiled: this is only in
the log of the dev stand, and its format depends on the framework of the application. Two functions do the common part:

- `getDevStandLog(aiRunId)` from `e2ed/utils/ai/devStand` returns the output of the server since the start of the run,
  also when the run uses the dev stand of another run. Each line has `text` (without the time and colors), `time` (ISO,
  UTC), `isInTestsRun` (whether tests were running at this time) and `serverStart` (the number of the start of the
  server). Without a dev stand there are no lines. The lines of `e2ed` itself (`[devStand] …`) and the output of the
  repair are skipped;
- `setMetricsSection({aiRunId, title, text})` from `e2ed/utils/ai/metrics` adds the section with this title to the end of
  `metrics.md`, or replaces it, so the script may be run many times.

```js
import {getDevStandLog} from 'e2ed/utils/ai/devStand';
import {setMetricsSection} from 'e2ed/utils/ai/metrics';

const [, , aiRunId] = process.argv;
const compilations = getDevStandLog(aiRunId).filter(({text}) => text.includes('Compiling'));

setMetricsSection({aiRunId, text: `Compilations: ${compilations.length}`, title: 'Dev server'});
```

### Data and privacy

The base pipeline sends nothing anywhere by itself: its commands work with local files, the local dev stand and the
browsers of the tests (the agents send what they read to the model, as any work in Claude Code or Codex).
Requests to external systems are made only by the project: its scripts (for example, `generateTestStubs.mjs` may create
cases in a test management system, and `processJournal.mjs` may send the run directory to a storage), its pack and its
dev stand (for example, the backend of the application). The run directory is not committed. If `processJournal.mjs`
sends it somewhere, remember what is in it:

- the changes and the documents of the project with the local additions, paths on this computer and the output of the
  tests;
- the transcripts of the agent about the run: everything that the human wrote in the session since the start of the run,
  and everything that the agent read, printed or thought;
- of the environment, only the variables `E2ED_…` (values that look like secrets by the names of the variables are
  hidden) and the version and the effort of the agent. The variables passed to the commands by `--env` are in the events
  as they are: never pass secrets so.

### Connecting a project

`npx e2ed-init` creates the sample `autotests` directory with the pack `autotests/packs/ai.ts` and the line
`/ai/*.local.md` in `autotests/.gitignore`. For an existing project:

1. **The pack `autotests/packs/ai.ts`**: tests of the pipeline run only by it (`e2ed-ai test`). It extends the main
   pack of the project (the one by which tests run locally and in CI) and must:
   - take the test files from the environment variable `E2ED_TEST_FILE_GLOBS` (a JSON array of files or globs, set
     by `e2ed-ai test`);
   - write the lite report and the HTML report under the names `AI_LITE_REPORT_FILE_NAME` and `AI_REPORT_FILE_NAME`
     from `e2ed/configurator` (`e2ed-ai test` reads the summary of a run from them), and the log `AI_LOG_FILE_NAME`;
   - run skipped tests too (`skipTests: []`) and run the given tests concurrently, up to a limit that the dev stand
     bears (in explore mode each test keeps its browser open);
   - keep all timeouts of the main pack: tests written by the pipeline then run by the main pack and must be stable
     there;
   - have no integrations that send results anywhere (test management systems, metrics, visual testing).

   The sample `autotests/packs/ai.ts` of `e2ed` shows all of this.

2. **Project scripts** in `autotests/scripts/`, run by Node from the project directory (the directory with
   `autotests`), in the pipeline always by `e2ed-ai script <aiRunId> <name> [arguments...]`; their contract is fixed:

   | Script                                                          | Contract                                                                                                                                                                                                                                                                                          |
   | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `lint.mjs`                                                      | checks all specs and tests and their links (test identifiers, names, steps), for example by `getCodeReport` from `e2ed/utils/parse`; prints `[OK]` or `[FAIL]` with one error per line                                                                                                            |
   | `generateTestStubs.mjs [--scenario-indexes "<indexes>"] <spec>` | creates test identifiers and test stub files (`generateTestStub` from `e2ed/generators`) for scenarios without identifier tags, adds the tags to the spec; prints JSON `{"tests": [{"isNew", "scenario", "testIdentifier", "testPath"}]}` for all scenarios                                       |
   | `fastLint.mjs [files...]`                                       | fast checks of the files (by default, of the changed files): linters with safe fixes, the type check, `lint.mjs`; exit code 0 without errors                                                                                                                                                      |
   | `fullLint.mjs`                                                  | all checks of the project as in CI (once at the end of a run)                                                                                                                                                                                                                                     |
   | `runLocalDevStand.mjs <aiRunId>`                                | starts the dev stand of the application for tests by `runDevStand` from `e2ed/utils/ai/devStand` and works until it is stopped                                                                                                                                                                    |
   | `processJournal.mjs <aiRunId>`                                  | processes the [journal](#journal) of the run (the directory `autotests/reports/ai/<aiRunId>`), for example sends it to a storage, or does nothing; works until everything is processed, exit code 0 only then; run by `e2ed` itself, many times during a run, so it handles only what has changed |

   With `--scenario-indexes`, `generateTestStubs.mjs` handles only the listed scenarios: indexes of scenarios in the
   spec from 0, in the order of the file (as `indexInFeature` of the code report), separated by commas and/or spaces,
   for example `--scenario-indexes "0, 2"`; an index that is not a scenario of the spec is an error with the list of
   scenarios. The pipeline uses it when a human excludes scenarios.

   `runDevStand` (only the API of Node, no external programs) takes on everything common: a busy port (including the
   same or a left over dev stand of another run), the log `devStand.log` with time stamps, the readiness checks,
   repeated attempts with an optional repair, stopping by signals and when the parent process (the session) is gone, and
   the fixed lines `[devStand] …` that the pipeline reads. The project gives only the command of the server, its
   environment (the backend, ports, flags), the ports, the readiness checks and the description of the dev stand (what
   distinguishes it from others at the same URL, usually the backend: a dev stand of another run with the same URL and
   description is used instead of a new one):

   ```js
   import {runDevStand} from 'e2ed/utils/ai/devStand';

   const port = Number(process.env.E2ED_AI_DEV_STAND_PORT || 3100);
   const url = `http://localhost:${port}`;

   process.exitCode = await runDevStand({
     aiRunId: process.argv[2],
     command: process.execPath,
     args: ['server.js'],
     cwd: projectDirectory,
     description: `backend ${backendUrl}`,
     env: {...process.env, API_URL: backendUrl, PORT: String(port)},
     ports: [port],
     readinessChecks: [{timeoutInMs: 120_000, url}],
     url,
   });
   ```

   The script reads the port from `E2ED_AI_DEV_STAND_PORT`, if it is set (see
   [Several working copies](#several-working-copies)); the tests of `e2ed-ai test` then open the pages at `url`.

3. **Project settings** `autotests/projectSettings.json`: `allTestFileGlobs`, `testIdentifierKey` and `stepTokens`
   (see [Project settings](#project-settings)): by them the code report links scenarios, tests and their steps.
4. **Optional:** the check of the HTML report steps (`assertHtmlReportSteps` in `doAfterPack` of the pack `ai.ts`,
   like in the sample `autotests/configurator` of `e2ed`): the steps of each passed test in the report must match the
   steps of its scenario.
5. **Project additions** `autotests/ai/<document>.md` (see [Customization](#customization)): everything specific to the project.
6. **The line `/ai/*.local.md`** in `autotests/.gitignore`.

So that any agent of the project (not only the pipeline) works with autotests by the same rules, point to the documents
from the instructions of the project (`AGENTS.md`, `CLAUDE.md`), for example:

```md
Print the document you need before the work (`node -e "require('e2ed/bin/ai')" -- doc <name>`):

- `code-rules`: before changing any file of `autotests/**`;
- `locators`: before adding or changing locators in the application code;
- `dev-stand`: to start a local dev stand for tests and to read its log;
- `test-runs`: to run tests on a local or deployed stand and to read results, including reports of CI;
- `explore`: to open a page as a test sees it (its user, data, configuration) and to work in its browser;
- `api`, `playwright-cli`: the API of e2ed and the commands of the browser.
```

### Customization

Every instruction of the pipeline is a named document of `e2ed`, printed by `e2ed-ai doc <document>` with three
layers, in the order of increasing priority:

- the base layer: from `e2ed`, common for all projects;
- the project additions `autotests/ai/<document>.md`: committed, for everybody in the project;
- the local additions `autotests/ai/<document>.local.md`: not committed, only for this computer.

When layers contradict each other, the later one wins. Absent additions are skipped; an addition without a base
document is reported as a warning. Additions are written as explicit deltas ("instead of X do Y", "additionally do
Z", "in phase F5 …"). A line `<!-- e2ed-ai include: <path> -->` in any layer is replaced by the content of the file
(the path is relative to the file with this line), so a project can share one file between the pipeline and its own
`AGENTS.md`.

| Document         | What it is                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `e2ed-ai`        | the playbook of the orchestrator: phases F0–F13, gates, state, budget, project scripts          |
| `code-rules`     | rules of the code of autotests: building blocks of `e2ed`, where code goes, page objects, steps |
| `api`            | the whole API of `e2ed` with signatures and descriptions (generated on build)                   |
| `locators`       | rules of placing locators in the application code (`create-locator`)                            |
| `inventory`      | what exists and what has to be added before the scenarios can be automated                      |
| `dev-stand`      | the local dev stand: starting it, a busy port, its log                                          |
| `explore`        | exploring the pages of tests in their browsers, stopping a test before a step                   |
| `test-runs`      | running tests on a local or deployed stand, reading failures and reports of CI                  |
| `implementer`    | the instructions of the implementer agent                                                       |
| `reviewer`       | the instructions of the reviewer agent: verdicts and findings                                   |
| `playwright-cli` | the commands of the browser CLI (the skill `playwright-cli` from Playwright)                    |

What projects usually put to their additions: the backend and how to check its contract when there is no local copy,
the policy of test data (testing endpoints of the backend or mocks; what to do when there is no endpoint), the
configuration of the application to check (feature flags and the like), the test management system and the layout of
test files, the naming and the directories of the project, the reference tests to follow, the signs of a slow or
broken dev stand in its log.

Settings of the pipeline that additions may change:

- **models and effort of the agents**: by default the implementer and the reviewer use the model of the session; a line
  in the project or local additions of `e2ed-ai` like "Call the implementer and the reviewer with model `sonnet`"
  makes the orchestrator pass it to each agent call (in Claude Code, only the aliases `opus`, `sonnet`, `haiku`, `fable`;
  Codex has its own names of models, so say in the line which of the two it is for); the model of the orchestrator is
  the model of the session;
- **the budget of test runs** (16 by default);
- **questions**: a project may forbid them (then the pipeline ends the run with a report instead of asking, except for
  an invalid spec).

**Options for this computer.** The script `runLocalDevStand.mjs` and the pack `ai.ts` may read environment variables
`E2ED_AI_*` for the cases when they do not work on this computer as is (a busy port, another OS, an overloaded dev
stand). Agents pass them by the flag `--env <NAME>=<value>` of `e2ed-ai script` and `e2ed-ai test` (see
[Environment variables of the commands](#environment-variables-of-the-commands)). For example, `E2ED_AI_DEV_STAND_PORT` is the port
of the dev stand instead of the default port of the project (see [Several working copies](#several-working-copies)), and
`E2ED_AI_CONCURRENCY` of the sample pack is the number of tests running at once. The project additions list the options
in a section "Options for this computer": of the script in `dev-stand`, of the pack in `test-runs`. An option never
changes what is checked (the set of tests, timeouts, retries, checks of the pack). The pipeline records every option it
used in the local additions of the same document and in its report.

### Outside the pipeline

The documents and commands of the pipeline also serve any agent or human who works with tests: to run a set of tests on
a local dev stand or on a deployed stand, to read their results, to open a page exactly as a test sees it.

1. Start a run without a spec: `e2ed-ai start` (its full form is in [Command `e2ed-ai`](#command-e2ed-ai)). It prints
   `aiRunId` and the run directory, where all artifacts will be. The pipeline never continues such a run.
2. For tests on a local dev stand, start it in the background: `e2ed-ai script <aiRunId> runLocalDevStand <aiRunId>`,
   and wait for `[devStand] ready: …`. For a deployed stand, no dev stand is needed: pass `--env E2ED_ORIGIN=<origin>`
   (and the variables of the project that choose the backend) to `e2ed-ai test`.
3. Run tests: `e2ed-ai test <aiRunId> <test files...>` prints the summary of the run and the paths of its artifacts. The
   tests open the dev stand of this run (or `E2ED_ORIGIN`, if it is passed). Only one run of `e2ed` works in a project
   at a time: the command waits while another one works.
4. Explore a page: `e2ed-ai test <aiRunId> --explore <test file>` keeps the browser of the test open after its end, and
   `--explore --stop-before-step '<step name>'` stops the test before this step. Then `e2ed-ai browser <aiRunId> …`
   works with the page by `playwright-cli`.
5. Stop the dev stand and finish the run: `e2ed-ai state <aiRunId> set status finished`.

The other project scripts (`lint.mjs`, `fastLint.mjs`, `fullLint.mjs`, `generateTestStubs.mjs`) need no run: outside the
pipeline they are run directly, for example `node autotests/scripts/fastLint.mjs`.

The details are in the documents `dev-stand`, `test-runs` and `explore`. The documents `code-rules`, `locators` (also
the skill `e2ed-locators`), `api` and `playwright-cli` are for any agent too; only `e2ed-ai`, `inventory`, `implementer`
and `reviewer` are for the pipeline alone. `e2ed-ai doc` without a name lists all documents.

`readHtmlReport`, `getFullTestRunsSummary` and `getResponsesTimeline` from `e2ed/utils/ai` read an HTML report (from a
file or from a URL, for example, a report of CI), summarize its test runs and print the timeline of HTTP responses.

### Several working copies

The pipeline and `e2ed-ai` work in the same way in every working copy of the project (for example, in git worktrees):
each has its own run directories, reports and local additions. Only the port of the dev stand is common for the whole
computer. To work in two copies at once, pass `--env E2ED_AI_DEV_STAND_PORT=<port>` when starting the dev stand in one
of them, and write this to its `autotests/ai/dev-stand.local.md`, so that agents always do so. The tests need no
setting: they take the address of the dev stand from its run.

### Command `e2ed-ai`

`e2ed-ai` is the command for AI agents (of the pipeline and outside it); a human can use it too. It is run from any
directory inside the project (so it always uses `e2ed` of this project):

```sh
node -e "require('e2ed/bin/ai')" -- help
```

In this file, `e2ed-ai <subcommand>` is short for `node -e "require('e2ed/bin/ai')" -- <subcommand>`. Subcommands: `doc`
(documents with their additions; without a name, the list of documents), `start` and `state` (a run, of the pipeline or
outside it, and its state), `script` (runs a project script and saves its output to the run directory), `test` (runs
tests by the pack `ai.ts`, in normal or explore mode, and prints the summary of the run) and `browser` (runs
`playwright-cli` from Playwright of `e2ed` in the run directory). `help <subcommand>` describes each of them.

#### Environment variables of the commands

The commands work in the same way in every shell (bash, zsh, PowerShell): everything is passed in their arguments. The
prefix `NAME=value <command>` does not work in PowerShell and `cmd`, so environment variables for the tests, the pack
and the dev stand are passed by the flag `--env <NAME>=<value>` (like in `docker run`; it may be repeated) of two
commands:

```sh
node -e "require('e2ed/bin/ai')" -- test <aiRunId> --env E2ED_ORIGIN=https://stand.example.com <test files...>
node -e "require('e2ed/bin/ai')" -- script <aiRunId> --env E2ED_AI_DEV_STAND_PORT=3200 runLocalDevStand <aiRunId>
```

- `E2ED_ORIGIN` (for `test`): the origin of a deployed stand, instead of the dev stand of the run;
- `E2ED_AI_DEV_STAND_PORT` (for the dev stand): its port instead of the default one of the project;
- the variables of the project: the options `E2ED_AI_*` of its pack and script, the backend of the tests and of the dev
  stand; the project describes them in its additions to `test-runs` and `dev-stand`.

A variable acts only on the command to which it is passed. In a usual run of the pipeline no variables are needed.

### Troubleshooting

- **There is no skill `e2ed-ai` in Claude Code or Codex**: install the pipeline (`npx e2ed-install-ai`) with the same
  `CLAUDE_CONFIG_DIR` and `CODEX_HOME` that they use (if these variables are set), and start a new session.
- **In Codex, the dev stand or the browser does not start, or there is no network**: the commands run in the sandbox (see
  [Rights in Codex](#rights-in-codex)).
- **The skill reports that the module `e2ed/bin/ai` is not found or not exported**: `e2ed` is not installed in the
  project of the spec, or its version is too old, or the project uses Yarn Plug'n'Play: install or update `e2ed`.
- **A test run fails with `Executable doesn't exist at …`**: the browsers of Playwright are not installed:
  `npx e2ed-install-browsers`.
- **The dev stand does not start** (`[devStand] not ready: …`): read `devStand.log` in the run directory; usually the
  project itself does not start (dependencies, build, environment).
- **`[devStand] port <port> is busy: …`**: another dev stand or another program listens on the port. The same dev stand
  (the same URL and description, for example the same backend) of another running run is used as is, and a left over
  dev stand of a finished or stopped run is stopped automatically; in all other cases the pipeline asks a human. The
  process of the dev stand of a run is in its `devStand.json` (`pid`): `SIGTERM` to it stops the dev stand with its
  server. To work in another working copy of the project at the same time, use another port (see
  [Several working copies](#several-working-copies)).
- **`Another run of e2ed works in this project …` and nothing happens**: two runs of `e2ed` in one project would spoil
  the reports of each other, so `e2ed-ai test` waits until the directory `autotests/reports/tmp` is removed at the end
  of the other run (an explore run works until its pages are closed). If no `e2ed` works, the directory is left over
  from a killed run: remove it.
- **All tests fail with navigation timeouts**: the dev stand is not up, or it compiles the pages for the first time;
  check `devStand.log` and open the page once (for example, with `curl`).
- **The pipeline continues an old run instead of starting a new one**: an unfinished run of the spec (status
  `running` or `waitingForAnswer`) is continued by default; ask for a new run (`/e2ed-ai <spec> --new` in Claude Code,
  `$e2ed-ai <spec> --new` in Codex).
- **The pipeline does not follow an addition**: print the document with all its layers (`e2ed-ai doc <document>`, see
  [Command `e2ed-ai`](#command-e2ed-ai)) and check that the addition is there; an addition without a base document (for
  example, after a rename) is reported as a warning.

### Limitations

- Only Claude Code and Codex. The pipeline was developed and checked in Claude Code; a full run in Codex, including
  the collection of its transcripts, is not checked yet.
- Only plain scenarios of a spec (`Scenario:`); `Scenario Outline` and scenarios inside `Rule:` are not supported.
- One test per scenario and one test per file.
- The tests of the pipeline run locally, on a dev stand started by the project script.

## License

[MIT][license-url]

[code-of-conduct-image]: https://img.shields.io/badge/Contributor%20Covenant-3.0-4baaaa.svg 'Contributor Covenant Code of Conduct'
[code-of-conduct-url]: CODE_OF_CONDUCT.md
[conventional-commits-image]: https://img.shields.io/badge/Conventional_Commits-1.0.0-yellow.svg 'The Conventional Commits specification'
[conventional-commits-url]: https://www.conventionalcommits.org/en/v1.0.0/
[license-image]: https://img.shields.io/badge/license-MIT-blue.svg 'The MIT License'
[license-url]: LICENSE
[npm-image]: https://img.shields.io/npm/v/e2ed.svg 'e2ed'
[npm-url]: https://www.npmjs.com/package/e2ed
[prettier-image]: https://img.shields.io/badge/code_style-prettier-ff69b4.svg 'Prettier code formatter'
[prettier-url]: https://prettier.io/
[typescript-image]: https://img.shields.io/badge/types-TypeScript-blue.svg 'Full TypeScript support'
[typescript-url]: https://www.typescriptlang.org/
