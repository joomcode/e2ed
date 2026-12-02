import {assertValueIsDefined} from '../assertValueIsDefined';

import {getStepOrderError} from './getStepOrderError';

import type {StepReferenceLabel, StepWithReference} from '../../../types/internal';

type Options = Readonly<{
  actualLabel: StepReferenceLabel;
  actualReference: string;
  actualSteps: readonly StepWithReference[];
  expectedLabel: StepReferenceLabel;
  expectedReference: string;
  expectedSteps: readonly StepWithReference[];
}>;

/**
 * Get step comparison errors (between expected steps and actual steps,
 * for example, between steps of scenario and steps of test).
 */
export const getStepComparisonErrors = ({
  actualLabel,
  actualReference,
  actualSteps,
  expectedLabel,
  expectedReference,
  expectedSteps,
}: Options): readonly string[] => {
  const errors: string[] = [];
  const expectedStepsHash: Record<string, number> = Object.create(null) as {};
  const actualStepsHash: Record<string, number> = Object.create(null) as {};

  for (let index = 0; index < actualSteps.length; index += 1) {
    const step = actualSteps[index];

    assertValueIsDefined(step, `Undefined step in ${JSON.stringify(actualSteps)}`);

    actualStepsHash[step.key] = index;
  }

  const expectedBothSteps: StepWithReference[] = [];
  const actualBothSteps: StepWithReference[] = [];

  for (let index = 0; index < expectedSteps.length; index += 1) {
    const step = expectedSteps[index];

    assertValueIsDefined(step, `Undefined step in ${JSON.stringify(expectedSteps)}`);

    if (step.key in actualStepsHash) {
      expectedBothSteps.push(step);
    } else {
      errors.push(`Step ${step.key} ${step.reference} is missing from ${actualReference}.`);
    }

    expectedStepsHash[step.key] = index;
  }

  for (const step of actualSteps) {
    if (step.key in expectedStepsHash) {
      actualBothSteps.push(step);
    } else {
      errors.push(
        `The ${actualReference} has an extra step ${step.key} ${step.reference} that is absent from ${expectedReference}.`,
      );
    }
  }

  const orderError = getStepOrderError({
    actualLabel,
    actualSteps: actualBothSteps,
    expectedLabel,
    expectedSteps: expectedBothSteps,
  });

  if (orderError !== undefined) {
    errors.push(orderError);
  }

  return errors;
};
