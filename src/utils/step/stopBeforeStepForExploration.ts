import {isLocalRun} from '../../configurator';
import {e2edEnvironment, IS_EXPLORE} from '../../constants/internal';
import {getRunId} from '../../context/runId';

import {getNormalizedStepName, STOPPED_BEFORE_STEP_MESSAGE_START} from '../ai';
import {E2edError} from '../error';
import {getTestRunEvent} from '../events';

/**
 * Returns `true`, if the test should be stopped before the step with this name
 * (in explore mode, by the environment variable `E2ED_EXPLORE_STOP_BEFORE_STEP`).
 * @internal
 */
export const getShouldStopBeforeStep = (name: string): boolean => {
  const {E2ED_EXPLORE_STOP_BEFORE_STEP: nameToStopBefore = ''} = e2edEnvironment;

  return (
    nameToStopBefore !== '' &&
    IS_EXPLORE &&
    isLocalRun &&
    getNormalizedStepName(name) === getNormalizedStepName(nameToStopBefore)
  );
};

/**
 * Stops the test before the step for exploration: the test run ends with an error,
 * so its browser is bound with the page in the state before the step.
 * The returned promise is never settled (instead of throwing an error, which the test code could catch),
 * so neither the step nor the code after it is executed.
 * @internal
 */
export const stopBeforeStepForExploration = async (name: string): Promise<void> => {
  getTestRunEvent(getRunId()).reject(
    new E2edError(`${STOPPED_BEFORE_STEP_MESSAGE_START}"${name}" for exploration`),
  );

  await new Promise(() => {});
};
