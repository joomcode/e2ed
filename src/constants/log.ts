import {ConsoleBackgroundColor} from './color';
import {TestRunStatus} from './testRun';

import type {StepKind} from 'parse-gherkin';

/**
 * Additional timeout for steps inside actions.
 * @internal
 */
export const ADDITIONAL_STEP_TIMEOUT = 1_000;

/**
 * Message of log for backend response error.
 */
export const BACKEND_RESPONSE_ERROR_LOG_MESSAGE = 'Got a backend response (';

/**
 * End of message of log about the wait before a retry of test
 * (the whole message is `Waited for <duration> before running this retry`).
 * @internal
 */
export const BEFORE_RETRY_WAIT_LOG_MESSAGE_END = ' before running this retry';

/**
 * Message of log for backend responses.
 */
export const BACKEND_RESPONSES_LOG_MESSAGE = 'Got a backend responses to log';

/**
 * Status of `LogEvent`.
 */
export const enum LogEventStatus {
  Failed = 'failed',
  Passed = 'passed',
}

/**
 * Type of `LogEvent`.
 */
export const enum LogEventType {
  Action = 1,
  Assert = 2,
  Entity = 3,
  Util = 4,
  InternalAction = 5,
  InternalAssert = 6,
  InternalCore = 7,
  InternalUtil = 8,
  Unspecified = 9,
  Given = 10,
  When = 11,
  Then = 12,
  And = 13,
  But = 14,
  Star = 15,
}

/**
 * `LogEvent` types of steps.
 */
export const LOG_EVENT_STEP_TYPES_MAP: Readonly<
  Record<
    | LogEventType.And
    | LogEventType.But
    | LogEventType.Given
    | LogEventType.Star
    | LogEventType.Then
    | LogEventType.When,
    StepKind
  >
> = {
  [LogEventType.Given]: 'Given',
  [LogEventType.When]: 'When',
  [LogEventType.Then]: 'Then',
  [LogEventType.And]: 'And',
  [LogEventType.But]: 'But',
  [LogEventType.Star]: '*',
};

/**
 * Background color of log message by test run status.
 * @internal
 */
export const MESSAGE_BACKGROUND_COLOR_BY_STATUS: Readonly<
  Record<TestRunStatus, ConsoleBackgroundColor>
> = {
  [TestRunStatus.Failed]: ConsoleBackgroundColor.Red,
  [TestRunStatus.Unknown]: ConsoleBackgroundColor.Magenta,
  [TestRunStatus.Passed]: ConsoleBackgroundColor.Green,
  [TestRunStatus.Skipped]: ConsoleBackgroundColor.BlackBright,
  [TestRunStatus.Manual]: ConsoleBackgroundColor.YellowGreen,
  [TestRunStatus.Broken]: ConsoleBackgroundColor.Yellow,
};
