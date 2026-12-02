import {LOG_EVENT_STEP_TYPES_MAP, type LogEventType} from '../../../constants/internal';

import {getFullStepDefinition} from './getFullStepDefinition';

import type {StepKind} from 'parse-gherkin';

import type {FullTestRun, StepWithReference} from '../../../types/internal';

const stepKindsByLogEventType: Readonly<Partial<Record<LogEventType, StepKind>>> =
  LOG_EVENT_STEP_TYPES_MAP;

/**
 * Get steps with reference for test run in HTML report (only top-level steps).
 */
export const getHtmlReportStepsWithReference = (
  fullTestRun: FullTestRun,
): readonly StepWithReference[] => {
  const steps: StepWithReference[] = [];
  const stepsHash: Record<string, number> = Object.create(null) as {};
  let stepNumber = 0;

  for (const {message, type} of fullTestRun.logEvents) {
    stepNumber += 1;

    const kind = stepKindsByLogEventType[type];

    if (kind === undefined) {
      continue;
    }

    if (message === '') {
      continue;
    }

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
