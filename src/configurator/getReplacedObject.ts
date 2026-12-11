/* eslint-disable no-param-reassign */

import {getReplacedFields} from './getReplacedFields';
import {hasToJsonMethod} from './hasToJsonMethod';

import type {AnyObject, FieldReplacer, PropertyKey} from '../types/internal';

type Options = Readonly<{
  replacedObjects: WeakMap<object, object>;
  replacer: FieldReplacer;
}>;

const maxPathLength = 500;

/**
 * Recursively get replaced object with replaced fields.
 * Each object is replaced only once: a repeated reference (including a cyclic one) gets the same
 * replaced object, so the result keeps the references of the original value, and the work does not
 * grow exponentially on objects with cycles or shared references (like errors of Playwright with its steps).
 * @internal
 */
export const getReplacedObject = <Value extends object>(
  path: PropertyKey[],
  originalValue: Value,
  options: Options,
): Value => {
  const {replacedObjects, replacer} = options;
  const pathLength = path.length;

  if (pathLength > maxPathLength) {
    return originalValue;
  }

  const alreadyReplacedObject = replacedObjects.get(originalValue);

  if (alreadyReplacedObject !== undefined) {
    return alreadyReplacedObject as Value;
  }

  const value = (
    hasToJsonMethod(originalValue) ? originalValue.toJSON(path.at(-1)) : originalValue
  ) as Value;

  const replacedObject = (Array.isArray(value) ? [] : {}) as Value;

  replacedObjects.set(originalValue, replacedObject);

  for (const field of getReplacedFields(value)) {
    path[pathLength] = field;

    const fieldValue = (value as AnyObject)[field];
    let newFieldValue = replacer(path, fieldValue, value);

    if (newFieldValue === undefined) {
      continue;
    }

    if (
      newFieldValue !== null &&
      typeof newFieldValue === 'object' &&
      !(newFieldValue instanceof String)
    ) {
      newFieldValue = getReplacedObject(path, newFieldValue, options);
    }

    (replacedObject as AnyObject)[field] = newFieldValue;
  }

  path.length = pathLength;

  return replacedObject;
};
