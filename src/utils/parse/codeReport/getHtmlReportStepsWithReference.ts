import {
  BACKEND_RESPONSE_ERROR_LOG_MESSAGE,
  BEFORE_RETRY_WAIT_LOG_MESSAGE_END,
  LOG_EVENT_STEP_TYPES_MAP,
  type LogEventType,
} from '../../../constants/internal';

import {getFullStepDefinition} from './getFullStepDefinition';

import type {StepKind} from 'parse-gherkin';

import type {
  FullTestRun,
  LogEvent,
  StepWithReference,
  TestMetaPlaceholder,
} from '../../../types/internal';

const stepKindsByLogEventType: Readonly<Partial<Record<LogEventType, StepKind>>> =
  LOG_EVENT_STEP_TYPES_MAP;

/**
 * Returns `true` if log event is a service event of e2ed, not a step: a backend response error,
 * a wait before a retry, or a group (not a step) of such events only (like a group of events before the first step).
 */
const isServiceLogEvent = ({children, message, type}: LogEvent): boolean => {
  if (
    message.startsWith(BACKEND_RESPONSE_ERROR_LOG_MESSAGE) ||
    message.endsWith(BEFORE_RETRY_WAIT_LOG_MESSAGE_END)
  ) {
    return true;
  }

  return (
    stepKindsByLogEventType[type] === undefined &&
    children !== undefined &&
    children.length > 0 &&
    children.every(isServiceLogEvent)
  );
};

/**
 * Get steps with reference for test run in HTML report (all top-level steps, except service events of e2ed).
 */
export const getHtmlReportStepsWithReference = <TestMeta = TestMetaPlaceholder>(
  fullTestRun: FullTestRun<TestMeta>,
): readonly StepWithReference[] => {
  const steps: StepWithReference[] = [];
  const stepsHash: Record<string, number> = Object.create(null) as {};
  let stepNumber = 0;

  for (const logEvent of fullTestRun.logEvents) {
    const {message, type} = logEvent;

    stepNumber += 1;

    if (isServiceLogEvent(logEvent)) {
      continue;
    }

    const kind = stepKindsByLogEventType[type] ?? 'Unknown';

    const step = {definition: message, kind};
    const fullDefinition = getFullStepDefinition(step);

    stepsHash[fullDefinition] =
      stepsHash[fullDefinition] === undefined ? 1 : stepsHash[fullDefinition] + 1;

    const count = stepsHash[fullDefinition];

    steps.push({
      key: getFullStepDefinition(step, count),
      reference: `in HTML report step ${stepNumber}`,
    });
  }

  return steps;
};
