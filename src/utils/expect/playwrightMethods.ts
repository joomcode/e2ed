/**
 * Internal Playwright methods of `expect` for any values (they are in types of `e2ed`).
 * @internal
 */
export const playwrightValueMethods = [
  'rejects',
  'resolves',
  'toBe',
  'toBeCloseTo',
  'toBeDefined',
  'toBeFalsy',
  'toBeGreaterThan',
  'toBeGreaterThanOrEqual',
  'toBeInstanceOf',
  'toBeLessThan',
  'toBeLessThanOrEqual',
  'toBeNaN',
  'toBeNull',
  'toBeTruthy',
  'toBeUndefined',
  'toContain',
  'toContainEqual',
  'toEqual',
  'toHaveLength',
  'toHaveProperty',
  'toMatch',
  'toMatchObject',
  'toStrictEqual',
  'toThrow',
  'toThrowError',
  'toMatchSnapshot',
] as const;

/**
 * Internal Playwright methods of `expect` for functions (mock functions and `toPass`):
 * they are not in types of `e2ed`.
 * @internal
 */
export const playwrightFunctionMethods = [
  'lastCalledWith',
  'lastReturnedWith',
  'nthCalledWith',
  'nthReturnedWith',
  'toBeCalled',
  'toBeCalledTimes',
  'toBeCalledWith',
  'toHaveBeenCalled',
  'toHaveBeenCalledTimes',
  'toHaveBeenCalledWith',
  'toHaveBeenLastCalledWith',
  'toHaveBeenNthCalledWith',
  'toHaveLastReturnedWith',
  'toHaveNthReturnedWith',
  'toHaveReturned',
  'toHaveReturnedTimes',
  'toHaveReturnedWith',
  'toReturn',
  'toReturnTimes',
  'toReturnWith',
  'toPass',
] as const;

/**
 * Internal Playwright methods of `expect` only for Playwright objects
 * (`Locator`, `Page`, `APIResponse`):
 * they do not work with selectors of `e2ed`.
 * @internal
 */
export const playwrightObjectMethods = [
  'toBeAttached',
  'toBeChecked',
  'toBeDisabled',
  'toBeEditable',
  'toBeEmpty',
  'toBeEnabled',
  'toBeFocused',
  'toBeHidden',
  'toBeOK',
  'toBeVisible',
  'toContainText',
  'toHaveAccessibleDescription',
  'toHaveAccessibleName',
  'toHaveAttribute',
  'toHaveClass',
  'toHaveCount',
  'toHaveCSS',
  'toHaveId',
  'toHaveJSProperty',
  'toHaveRole',
  'toHaveText',
  'toHaveTitle',
  'toHaveURL',
  'toHaveValue',
  'toHaveValues',
  'toHaveScreenshot',
] as const;
