import {LogEventType} from './constants/internal';
import {getTestRunPromise} from './context/testRunPromise';
import {setCustomInspectOnFunction} from './utils/fn';
import {generalLog} from './utils/generalLog';
import {logAndGetLogEvent} from './utils/log';
import {setReadonlyProperty} from './utils/object';
import {
  getShouldStopBeforeStep,
  processStepError,
  runStepBody,
  stopBeforeStepForExploration,
  updateStepPayload,
} from './utils/step';

import type {
  LogEvent,
  LogPayload,
  StepBody,
  StepErrorProperties,
  StepOptions,
  UtcTimeInMs,
  Void,
} from './types/internal';

/**
 * Declares a test step (could calls Playwright's `test.step` function inside).
 */
// eslint-disable-next-line max-statements
export const step = async (
  name: string,
  body?: StepBody,
  options: StepOptions = {},
): Promise<void> => {
  if (getShouldStopBeforeStep(name)) {
    await stopBeforeStepForExploration(name);
  }

  if (body !== undefined) {
    setCustomInspectOnFunction(body);
  }

  let logEvent: LogEvent | undefined;

  const errorProperties: StepErrorProperties = {
    stepBody: body,
    stepName: name,
    stepOptions: {...options, payload: {...options.payload}},
  };
  let isTestRunCompleted = false;
  let payload = undefined as LogPayload | Void;
  let stepError: unknown;

  try {
    const testRunPromise = getTestRunPromise();

    void testRunPromise.then(() => {
      isTestRunCompleted = true;
    });

    if (options?.skipLogs !== true) {
      logEvent = logAndGetLogEvent(
        name,
        options?.payload,
        options?.type ?? LogEventType.InternalCore,
      );
    }

    const {
      bodyError,
      hasError,
      payload: additionalPayload,
    } = await runStepBody({
      body,
      errorProperties,
      logEvent,
      name,
      stepOptions: options,
    });

    payload = additionalPayload;

    if (hasError) {
      throw bodyError;
    }
  } catch (error) {
    stepError = processStepError({error, errorProperties, logEvent});

    if (isTestRunCompleted) {
      await new Promise(() => {});
    }

    throw stepError;
  } finally {
    if (logEvent !== undefined) {
      const endTime = Date.now() as UtcTimeInMs;

      setReadonlyProperty(logEvent, 'endTime', endTime);

      if (payload !== undefined) {
        updateStepPayload(logEvent, payload);
      }

      generalLog(`Step "${name}" completed`, {
        body,
        step: {...logEvent, children: logEvent.children?.map(({message}) => message)},
        stepError,
      });
    }
  }
};

/**
 * Given step.
 */
export const Given = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.Given});

/**
 * When step.
 */
export const When = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.When});

/**
 * Then step.
 */
export const Then = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.Then});

/**
 * And step.
 */
export const And = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.And});

/**
 * But step.
 */
export const But = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.But});

/**
 * Star step.
 */
export const Star = (
  name: string,
  body: StepBody,
  options: Omit<StepOptions, 'type'> = {},
): Promise<void> => step(name, body, {...options, type: LogEventType.Star});
