const backslashAndQuotesRegExp = /["'\\`«»‘’‚‛“”„‟‹›]/g;
const spacesRegExp = /\s+/g;

/**
 * Get name of step for comparison: without quotes of any kind and backslashes, and with single spaces.
 * So a step name can be passed through a shell, where quotes are hard to escape.
 * @internal
 */
export const getNormalizedStepName = (name: string): string =>
  name.replace(backslashAndQuotesRegExp, '').replace(spacesRegExp, ' ').trim();
