/* eslint-disable max-lines, @typescript-eslint/naming-convention, @typescript-eslint/no-non-null-assertion */

import {inspect} from 'node:util';

import {RETRY_KEY} from '../../constants/internal';
import {getFrameContext} from '../../context/frameContext';
import {
  type AttributesOptions,
  createTestLocator,
  type LocatorFunction,
  type Stringifiable,
} from '../../createLocator';
import {getPlaywrightPage} from '../../useContext';

import {getAttributeCssSelector} from './getAttributeCssSelector';

import type {Locator as PlaywrightLocator} from '@playwright/test';

import type {SelectorPropertyRetryData} from '../../types/internal';

const setRetryData = (
  promise: Promise<unknown>,
  retryData: Omit<SelectorPropertyRetryData, 'selector'> & {selector: Selector},
): void => {
  // eslint-disable-next-line no-param-reassign
  (promise as {[RETRY_KEY]?: unknown})[RETRY_KEY] = retryData;
};

function toJSON(this: object): string {
  return JSON.stringify(this);
}

type Args = readonly (RegExp | number | string)[];

type Kind = 'css' | 'filter' | 'find' | 'nth' | 'parent' | 'withText';

type Options = Readonly<{
  args?: Args | undefined;
  cssString: string;
  kind?: Kind;
  parentSelector?: Selector;
}> &
  AttributesOptions;

/**
 * Selector.
 */
class Selector {
  /**
   * Readable description of the selector (its CSS selector and the chain of methods), for logs and errors.
   */
  readonly description: string;

  private readonly args: Args | undefined;

  private readonly cssString: string;

  private readonly kind: 'css' | 'filter' | 'find' | 'nth' | 'parent' | 'withText';

  private readonly locator: LocatorFunction<string>;

  private readonly parameterAttributePrefix: string;

  private readonly parentSelector: Selector | undefined;

  private readonly testIdAttribute: string;

  private readonly testIdSeparator: string;

  protected constructor({
    args,
    cssString,
    kind = 'css',
    parameterAttributePrefix,
    parentSelector,
    testIdAttribute,
    testIdSeparator,
  }: Options) {
    this.args = args;
    this.cssString = cssString;
    this.description =
      kind === 'css' ? cssString : `${parentSelector!.description}.${kind}(${args?.join(', ')})`;
    this.kind = kind;
    this.locator = createTestLocator({
      attributesOptions: {parameterAttributePrefix, testIdAttribute, testIdSeparator},
      createLocatorByCssSelector: (selector) => selector,
      supportWildcardsInCssSelectors: true,
    }).locator;
    this.parameterAttributePrefix = parameterAttributePrefix;
    this.parentSelector = parentSelector;
    this.testIdAttribute = testIdAttribute;
    this.testIdSeparator = testIdSeparator;
  }

  /**
   * Bounding rectangle of the element (zero rectangle, if there is no element). Retried when passed to
   * `expect`.
   */
  get boundingClientRect(): Promise<DOMRectReadOnly> {
    const result = this.getPlaywrightLocator()
      .boundingBox()
      .then((box) => {
        const {height, width, x, y} = box ?? {height: 0, width: 0, x: 0, y: 0};

        const bottom = height + y;
        const right = width + x;

        return {bottom, height, left: x, right, toJSON, top: y, width, x, y};
      });

    setRetryData(result, {property: 'boundingClientRect', selector: this});

    return result;
  }

  /**
   * Whether the checkbox or the radio button is checked (`null`, if it cannot be read: there is no element,
   * or it is not a checkbox or a radio button). Retried when passed to `expect`.
   */
  get checked(): Promise<boolean | null> {
    const result = this.getPlaywrightLocator()
      .isChecked()
      .catch(() => null);

    setRetryData(result, {property: 'checked', selector: this});

    return result;
  }

  /**
   * Number of elements matching the selector. Retried when passed to `expect`.
   */
  get count(): Promise<number> {
    const result = this.getPlaywrightLocator().count();

    setRetryData(result, {property: 'count', selector: this});

    return result;
  }

  /**
   * Whether at least one element matches the selector (it may be invisible). Retried when passed to `expect`.
   */
  get exists(): Promise<boolean> {
    const result = this.getPlaywrightLocator()
      .count()
      .then((count) => count > 0);

    setRetryData(result, {property: 'exists', selector: this});

    return result;
  }

  /**
   * `scrollHeight` of the element. Retried when passed to `expect`.
   */
  get scrollHeight(): Promise<number> {
    const result = this.getPlaywrightLocator().evaluate((element) => element.scrollHeight);

    setRetryData(result, {property: 'scrollHeight', selector: this});

    return result;
  }

  /**
   * `scrollLeft` of the element. Retried when passed to `expect`.
   */
  get scrollLeft(): Promise<number> {
    const result = this.getPlaywrightLocator().evaluate((element) => element.scrollLeft);

    setRetryData(result, {property: 'scrollLeft', selector: this});

    return result;
  }

  /**
   * `scrollTop` of the element. Retried when passed to `expect`.
   */
  get scrollTop(): Promise<number> {
    const result = this.getPlaywrightLocator().evaluate((element) => element.scrollTop);

    setRetryData(result, {property: 'scrollTop', selector: this});

    return result;
  }

  /**
   * `scrollWidth` of the element. Retried when passed to `expect`.
   */
  get scrollWidth(): Promise<number> {
    const result = this.getPlaywrightLocator().evaluate((element) => element.scrollWidth);

    setRetryData(result, {property: 'scrollWidth', selector: this});

    return result;
  }

  /**
   * Text content of the element, with the text of all its descendants (empty string, if there is none).
   * Retried when passed to `expect`.
   */
  get textContent(): Promise<string> {
    const result = this.getPlaywrightLocator()
      .textContent()
      .then((content) => content ?? '');

    setRetryData(result, {property: 'textContent', selector: this});

    return result;
  }

  /**
   * Value of the input, the textarea or the select (`null`, if the element has no value). Retried when passed
   * to `expect`.
   */
  get value(): Promise<string | null> {
    const result = this.getPlaywrightLocator()
      .inputValue()
      .catch(() => null);

    setRetryData(result, {property: 'value', selector: this});

    return result;
  }

  /**
   * Whether the element is visible. Retried when passed to `expect`.
   */
  get visible(): Promise<boolean> {
    const result = this.getPlaywrightLocator().isVisible();

    setRetryData(result, {property: 'visible', selector: this});

    return result;
  }

  /**
   * Creates a selector by CSS selector and attributes options (used by `createSelectorFunction`; in tests,
   * use the selector functions of the project).
   */
  static create({
    cssString,
    parameterAttributePrefix,
    testIdAttribute,
    testIdSeparator,
  }: Pick<Options, keyof AttributesOptions | 'cssString'>): Selector {
    return new Selector({cssString, parameterAttributePrefix, testIdAttribute, testIdSeparator});
  }

  /**
   * Creates a new root selector by CSS selector, with the same attributes options.
   */
  createSelector(cssString: string): Selector {
    const {parameterAttributePrefix, testIdAttribute, testIdSeparator} = this;

    return new Selector({cssString, parameterAttributePrefix, testIdAttribute, testIdSeparator});
  }

  /**
   * Narrows the matched elements to the ones that also match the CSS selector.
   */
  filter(cssSelectorString: string): Selector {
    return this.createChildSelector('filter', [cssSelectorString]);
  }

  /**
   * Narrows the matched elements to the ones with the locator parameter of the given value.
   */
  filterByLocatorParameter(parameter: string, value: string): Selector {
    return this.filter(getAttributeCssSelector(this.getParameterAttribute(parameter), value));
  }

  /**
   * Narrows the matched elements to the ones with the test id built from the parts (as by `locator(…)`).
   */
  filterByTestId(...args: readonly [Stringifiable, ...Stringifiable[]]): Selector {
    return this.filter(this.locator(...(args as [Stringifiable])));
  }

  /**
   * Finds the descendants of the matched elements that match the CSS selector.
   */
  find(cssSelectorString: string): Selector {
    return this.createChildSelector('find', [cssSelectorString]);
  }

  /**
   * Finds the descendants of the matched elements with the locator parameter of the given value.
   */
  findByLocatorParameter(parameter: string, value: string): Selector {
    return this.find(getAttributeCssSelector(this.getParameterAttribute(parameter), value));
  }

  /**
   * Finds the descendants of the matched elements with the test id built from the parts (as by `locator(…)`).
   */
  findByTestId(...args: readonly [Stringifiable, ...Stringifiable[]]): Selector {
    return this.find(this.locator(...(args as [Stringifiable])));
  }

  /**
   * Value of the attribute of the element (`null`, if there is no such attribute). Retried when passed to
   * `expect`.
   */
  getAttribute(attributeName: string): Promise<string | null> {
    const result = this.getPlaywrightLocator().getAttribute(attributeName);

    setRetryData(result, {args: [attributeName], property: 'getAttribute', selector: this});

    return result;
  }

  /**
   * Value of the locator parameter of the element (`null`, if there is no such parameter). Retried when
   * passed to `expect`.
   */
  getLocatorParameter(parameter: string): Promise<string | null> {
    return this.getAttribute(this.getParameterAttribute(parameter));
  }

  /**
   * Playwright `Locator` of this selector, built at the moment of the call in the current tab (and in the
   * iframe after `switchToIframe`). Use it only when e2ed has no means for the task.
   */
  getPlaywrightLocator(): PlaywrightLocator {
    const args = this.args!;
    const selector = this.parentSelector!;

    switch (this.kind) {
      case 'css':
        return (getFrameContext() ?? getPlaywrightPage()).locator(this.cssString);

      case 'filter':
        return selector.getPlaywrightLocator().and(getPlaywrightPage().locator(String(args[0])));

      case 'find':
        return selector
          .getPlaywrightLocator()
          .locator(getPlaywrightPage().locator(String(args[0])));

      case 'nth':
        return args[0] === -1
          ? selector.getPlaywrightLocator().last()
          : selector.getPlaywrightLocator().nth(Number(args[0]));

      case 'parent':
        return selector.getPlaywrightLocator().locator('xpath=..');

      case 'withText':
        return selector.getPlaywrightLocator().filter({hasText: args[0] as RegExp | string});
    }
  }

  /**
   * Computed value of the CSS property of the element. Retried when passed to `expect`.
   */
  getStyleProperty(propertyName: string): Promise<string> {
    const result = this.getPlaywrightLocator().evaluate(
      (element, property) => getComputedStyle(element).getPropertyValue(property),
      propertyName,
    );

    setRetryData(result, {args: [propertyName], property: 'getStyleProperty', selector: this});

    return result;
  }

  /**
   * Test id of the element (`null`, if there is none). Retried when passed to `expect`.
   */
  getTestId(): Promise<string | null> {
    return this.getAttribute(this.testIdAttribute);
  }

  /**
   * Whether the element has the attribute. Retried when passed to `expect`.
   */
  hasAttribute(attributeName: string): Promise<boolean> {
    const result = this.getPlaywrightLocator()
      .getAttribute(attributeName)
      .then((attribute) => typeof attribute === 'string');

    setRetryData(result, {args: [attributeName], property: 'hasAttribute', selector: this});

    return result;
  }

  /**
   * Whether the element has the locator parameter. Retried when passed to `expect`.
   */
  hasLocatorParameter(parameter: string): Promise<boolean> {
    return this.hasAttribute(this.getParameterAttribute(parameter));
  }

  /**
   * Whether the element has a test id. Retried when passed to `expect`.
   */
  hasTestId(): Promise<boolean> {
    return this.hasAttribute(this.testIdAttribute);
  }

  /**
   * Selects the element with the index among the matched elements (from 0; `-1` is the last one).
   */
  nth(index: number): Selector {
    return this.createChildSelector('nth', [index]);
  }

  /**
   * Selects the parent elements of the matched elements.
   */
  parent(): Selector {
    return this.createChildSelector('parent');
  }

  /**
   * JSON presentation of the selector (its description).
   */
  toJSON(): {description: string} {
    return {description: this.description};
  }

  /**
   * Custom string presentation of selector.
   */
  toString(): string {
    return `<Selector for ${this.description}>`;
  }

  /**
   * Narrows the matched elements to the ones that contain the text (a substring) or match the regular
   * expression.
   */
  withText(textOrRegExp: RegExp | string): Selector {
    return this.createChildSelector('withText', [textOrRegExp]);
  }

  private createChildSelector(kind: Kind, args?: Args): Selector {
    const {cssString, parameterAttributePrefix, testIdAttribute, testIdSeparator} = this;

    return new Selector({
      args,
      cssString,
      kind,
      parameterAttributePrefix,
      parentSelector: this,
      testIdAttribute,
      testIdSeparator,
    });
  }

  private getParameterAttribute(parameter: string): string {
    return this.parameterAttributePrefix + parameter;
  }
}

/**
 * Custom presentation of selector for `nodejs` `inspect`.
 */
// eslint-disable-next-line @typescript-eslint/unbound-method
Selector.prototype[inspect.custom as unknown as 'toString'] = Selector.prototype.toString;

export {Selector};
