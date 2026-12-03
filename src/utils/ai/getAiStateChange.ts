import {E2edError} from '../error';

import {AI_RUN_STATUSES} from './constants';

import type {AiState} from '../../types/internal';

type Options = Readonly<{action: string; key: string; value: string | undefined}>;

const keyRegExp = /^[A-Za-z]\w*$/;

const managedKeys: readonly string[] = [
  'aiRunId',
  'createdAt',
  'e2edVersion',
  'playwrightVersion',
  'specPath',
  'testsRuns',
  'updatedAt',
] satisfies readonly (keyof AiState)[];

const stringKeys: readonly string[] = ['phase', 'status'];

/**
 * Parses value of state field: as JSON, if it is a valid JSON, and as a string otherwise.
 */
const parseValue = (key: string, value: string): unknown => {
  if (stringKeys.includes(key)) {
    return value;
  }

  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
};

/**
 * Get function, that applies change of one field (by `e2ed-ai state` action) to AI pipeline run state.
 * @internal
 */
export const getAiStateChange = ({action, key, value}: Options): ((state: AiState) => AiState) => {
  if (!keyRegExp.test(key)) {
    throw new E2edError(
      `Invalid state field name ${JSON.stringify(key)} (expected like "baselineLintErrors")`,
    );
  }

  if (managedKeys.includes(key)) {
    throw new E2edError(`State field "${key}" is managed by e2ed-ai itself and cannot be changed`);
  }

  if (action === 'delete') {
    if (value !== undefined) {
      throw new E2edError('Action "delete" does not take a value (see "e2ed-ai help state")');
    }

    if (key === 'status') {
      throw new E2edError('State field "status" is required and cannot be deleted');
    }

    return ({[key]: _deletedValue, ...state}) => state as AiState;
  }

  if (value === undefined || (action !== 'append' && action !== 'set')) {
    throw new E2edError(
      `Unknown state action ${JSON.stringify(action)} or missing value (see "e2ed-ai help state")`,
    );
  }

  const parsedValue = parseValue(key, value);

  if (key === 'status' && !(AI_RUN_STATUSES as readonly unknown[]).includes(parsedValue)) {
    throw new E2edError(
      `Invalid status ${JSON.stringify(value)}; valid statuses: ${AI_RUN_STATUSES.join(', ')}`,
    );
  }

  if (action === 'set') {
    return (state) => ({...state, [key]: parsedValue});
  }

  return (state) => {
    const previousValue = state[key] ?? [];

    if (!Array.isArray(previousValue)) {
      throw new E2edError(`Cannot append to state field "${key}", because it is not an array`);
    }

    return {...state, [key]: [...(previousValue as unknown[]), parsedValue]};
  };
};
