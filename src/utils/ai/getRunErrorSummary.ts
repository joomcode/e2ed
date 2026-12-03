const maxSummaryLength = 600;

// eslint-disable-next-line no-control-regex
const ansiEscapeRegExp = /(?:\u001B|\\x1B)\[[\d;]*m/g;
const causeRegExp = /^\s*cause: (["'`])(.*?)(?:\\n)?\1(?: \+)?,?$/;
const expectationRegExp = /^(?:Expected|Received): .+$/;
const messageRegExp = /^\s*message: (["'`])(.*)\1,?$/;
const testFileFrameRegExp = /\(?[^\s(]*?(autotests\/[^\s()]+:\d+:\d+)\)?$/;

/**
 * Get short summary of test run error from HTML report (one line with message, its cause,
 * expected and received values of failed assertion and the place of error in the test file, if any).
 * @internal
 */
export const getRunErrorSummary = (runError: string): string => {
  const lines = runError.replace(ansiEscapeRegExp, '').split('\n');
  const message =
    lines.map((line) => messageRegExp.exec(line)?.[2]).find((match) => match !== undefined) ??
    lines.find((line) => line.trim() !== '')?.trim() ??
    '';
  const details: string[] = [];
  const cause = lines
    .map((line) => causeRegExp.exec(line)?.[2])
    .find((match) => match !== undefined);

  if (cause !== undefined) {
    details.push(`cause: ${cause}`);
  }

  details.push(...lines.filter((line) => expectationRegExp.test(line)));

  const place = lines
    .filter((line) => line.trimStart().startsWith('at ') && !line.includes('node_modules'))
    .map((line) => testFileFrameRegExp.exec(line)?.[1])
    .find((match) => match !== undefined);

  if (place !== undefined) {
    details.push(`at ${place}`);
  }

  const summary = details.length === 0 ? message : `${message} (${details.join('; ')})`;

  return summary.length > maxSummaryLength ? `${summary.slice(0, maxSummaryLength)}…` : summary;
};
