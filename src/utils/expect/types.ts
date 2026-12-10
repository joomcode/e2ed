import type {Expect as PlaywrightExpect} from '@playwright/test';

import type {
  DimensionsString,
  Fn,
  ScreenshotLogFields,
  ToBeInViewportOptions,
  ToMatchScreenshotOptions,
  Url,
} from '../../types/internal';

import type {Expect} from './Expect';

type ElementOf<Type> = Type extends (infer Element)[] ? Element : never;

type EnsureString<Type> = Type extends string ? string : never;

type Extend<Type, Extended> = Type extends Extended ? Extended : never;

type PlaywrightMatchers = ReturnType<PlaywrightExpect>;

/**
 * Additional log fields for `toMatchScreenshot` assertion.
 * @internal
 */
export type AdditionalLogFields = {
  actual: ScreenshotLogFields | undefined;
  diff: ScreenshotLogFields | undefined;
  expected:
    | ScreenshotLogFields
    | {
        dimensions: DimensionsString | undefined;
        readonly screenshotId: string;
        url: Url | undefined;
      };
  isLocalRun: string | undefined;
};

/**
 * All assertion functions keys (names of assertion functions, like `eql`, `match`, etc).
 * @internal
 */
export type AssertionFunctionKey = keyof NonSelectorAdditionalMatchers<{}> | keyof SelectorMatchers;

/**
 * Assertion function built in `Expect` class.
 * @internal
 */
export type AssertionFunction<Type> = (this: void, ...args: readonly unknown[]) => Type;

/**
 * Object with all assertion functions.
 * @internal
 */
export type AssertionFunctionsRecord<Type> = Readonly<
  Record<AssertionFunctionKey, AssertionFunction<Type>>
>;

/**
 * Method of `Expect` class.
 * @internal
 */
export type ExpectMethod = (this: Expect, ...args: readonly unknown[]) => Promise<unknown>;

/**
 * Addition matchers.
 * With a lazy property of a selector as `actual` (not awaited), they are retried until the check passes
 * or `assertionTimeout` expires.
 */
export type NonSelectorAdditionalMatchers<Actual> = Readonly<{
  /**
   * Checks that the actual string contains the substring, the actual array contains the element, or the actual object contains the properties.
   */
  contains: <R>(
    expected: ElementOf<Actual> | EnsureString<Actual> | Extend<Actual, R>,
  ) => Promise<void>;
  /**
   * Checks that the actual value is deeply equal to the expected one.
   */
  eql: (expected: Actual) => Promise<void>;
  /**
   * Checks that the actual number is greater than the expected one.
   */
  gt: (expected: number) => Promise<void>;
  /**
   * Checks that the actual number is greater than or equal to the expected one.
   */
  gte: (expected: number) => Promise<void>;
  /**
   * Checks that the actual number is less than the expected one.
   */
  lt: (expected: number) => Promise<void>;
  /**
   * Checks that the actual number is less than or equal to the expected one.
   */
  lte: (expected: number) => Promise<void>;
  /**
   * Checks that the actual string matches the regular expression.
   */
  match: (re: RegExp) => Promise<void>;
  /**
   * Checks that the actual string, array or object does not contain the value (as in `contains`).
   */
  notContains: <R>(
    unexpected: ElementOf<Actual> | EnsureString<Actual> | Extend<Actual, R>,
  ) => Promise<void>;
  /**
   * Checks that the actual value is not deeply equal to the unexpected one.
   */
  notEql: (unexpected: Actual) => Promise<void>;
  /**
   * Checks that the actual value is falsy.
   */
  notOk: () => Promise<void>;
  /**
   * Checks that the actual value is truthy.
   */
  ok: () => Promise<void>;
}>;

/**
 * All matchers.
 */
export type NonSelectorMatchers<Actual> = NonSelectorAdditionalMatchers<Actual> & {
  readonly [Key in keyof PlaywrightMatchers]: Fn<
    PlaywrightMatchers[Key] extends (...args: infer Args) => unknown ? Args : never,
    Promise<void>,
    void
  >;
};

/**
 * Matchers for selector.
 * TODO: support LocatorAssertions
 */
export type SelectorMatchers = Readonly<{
  /**
   * Ensures that selector element intersects viewport, according to the intersection observer API.
   */
  toBeInViewport: (options?: ToBeInViewportOptions) => Promise<void>;

  /**
   * Checks that the selector screenshot matches the one specified by `expectedScreenshotId`.
   */
  toMatchScreenshot: (
    expectedScreenshotId: string,
    options?: ToMatchScreenshotOptions,
  ) => Promise<void>;
}>;
