import type {StepReferenceLabel, StepWithReference} from '../../../types/internal';

type Options = Readonly<{
  actualLabel: StepReferenceLabel;
  actualSteps: readonly StepWithReference[];
  expectedLabel: StepReferenceLabel;
  expectedSteps: readonly StepWithReference[];
}>;

/**
 * Compares the order of two arrays of steps (expected and actual) and return an error if they differ.
 * @internal
 */
export const getStepOrderError = ({
  actualLabel,
  actualSteps,
  expectedLabel,
  expectedSteps,
}: Options): string | undefined => {
  const unorderedExpectedSteps: StepWithReference[] = [];
  const unorderedActualSteps: StepWithReference[] = [];

  for (let index = 0; index < expectedSteps.length; index += 1) {
    const expectedStep = expectedSteps[index];
    const actualStep = actualSteps[index];

    if (
      expectedStep !== undefined &&
      actualStep !== undefined &&
      expectedStep.key !== actualStep.key
    ) {
      unorderedExpectedSteps.push(expectedStep);
      unorderedActualSteps.push(actualStep);
    }
  }

  if (unorderedExpectedSteps.length === 0) {
    return;
  }

  const expectedStepsMessage = unorderedExpectedSteps
    .map(({key, reference}) => `${key} ${reference}`)
    .join(',\n');
  const actualStepsMessage = unorderedActualSteps
    .map(({key, reference}) => `${key} ${reference}`)
    .join(',\n');

  return [
    `The following steps appear in a different order in the ${expectedLabel} and the ${actualLabel}.`,
    `In the ${expectedLabel} the order is:`,
    `${expectedStepsMessage}.`,
    `In the ${actualLabel} the order is:`,
    `${actualStepsMessage}.`,
  ].join('\n');
};
