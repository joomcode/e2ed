import {
  BACKEND_RESPONSE_ERROR_LOG_MESSAGE,
  LOG_EVENT_STEP_TYPES_MAP,
  type LogEventType,
} from '../../../constants/internal';

import {getFullStepDefinition} from './getFullStepDefinition';

import type {StepKind} from 'parse-gherkin';

import type {FullTestRun, StepWithReference, TestMetaPlaceholder} from '../../../types/internal';

const stepKindsByLogEventType: Readonly<Partial<Record<LogEventType, StepKind>>> =
  LOG_EVENT_STEP_TYPES_MAP;

/**
 * Get steps with reference for test run in HTML report (all top-level steps).
 */
export const getHtmlReportStepsWithReference = <TestMeta = TestMetaPlaceholder>(
  fullTestRun: FullTestRun<TestMeta>,
): readonly StepWithReference[] => {
  const steps: StepWithReference[] = [];
  const stepsHash: Record<string, number> = Object.create(null) as {};
  let stepNumber = 0;

  for (const {message, type} of fullTestRun.logEvents) {
    stepNumber += 1;

    if (message.startsWith(BACKEND_RESPONSE_ERROR_LOG_MESSAGE)) {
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
