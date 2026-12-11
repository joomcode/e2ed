const bindMessageRegExp =
  /Browser of test "(.*)" with status "(\w+)" is bound as "([^"]+)" for exploration/;
const notBoundMessageRegExp =
  /Cannot bind browser of test "(.*)" for exploration: ("(?:[^"\\]|\\.)*")/;
const statusMessageRegExp =
  /Test "(.*)" ended with status "(\w+)" in explore mode(?:; error of the test: ("(?:[^"\\]|\\.)*"))?/;

/**
 * Get line about the browser of test that was not published for exploration.
 * @internal
 */
export const getNotPublishedLine = (name: string, reason: string): string =>
  `Browser of test "${name}" was not published for exploration (${reason})\n`;

/**
 * Updates the names of passed tests whose browsers were not published yet (in explore mode)
 * by the line of e2ed output: a passed test is added, a test with a line about its browser is removed.
 * @internal
 */
export const updatePassedTestsWithoutBrowser = (line: string, names: Set<string>): void => {
  const statusMatch = statusMessageRegExp.exec(line);

  if (statusMatch !== null) {
    const [, name, status] = statusMatch;

    if (name !== undefined && status === 'passed') {
      names.add(name);
    }

    return;
  }

  const browserMatch = bindMessageRegExp.exec(line) ?? notBoundMessageRegExp.exec(line);

  if (browserMatch?.[1] !== undefined) {
    names.delete(browserMatch[1]);
  }
};

/**
 * Get line about status of test or about its browser bound for exploration,
 * by the line of e2ed output (or `undefined`, if the line is not about them).
 * @internal
 */
export const getExploreLine = (aiRunId: string, line: string): string | undefined => {
  const statusMatch = statusMessageRegExp.exec(line);

  if (statusMatch !== null) {
    const [, name, status, errorJson] = statusMatch;
    const error = errorJson === undefined ? '' : `: ${String(JSON.parse(errorJson))}`;

    return `Test "${name}" ${status}${error}\n`;
  }

  const notBoundMatch = notBoundMessageRegExp.exec(line);

  if (notBoundMatch !== null) {
    const [, name, errorJson] = notBoundMatch;

    return getNotPublishedLine(String(name), String(JSON.parse(errorJson ?? '""')));
  }

  const bindMatch = bindMessageRegExp.exec(line);

  if (bindMatch === null) {
    return undefined;
  }

  const [, name, status, bindName] = bindMatch;
  const attach = `e2ed-ai browser ${aiRunId} attach ${bindName}`;
  const command = `e2ed-ai browser ${aiRunId} -s=${bindName}`;

  if (status === 'passed') {
    return `Browser of test "${name}" is ready for exploration: attach to it by "${attach}", then run playwright-cli commands by "${command} <command>"\n`;
  }

  return `Browser of test "${name}" (${status}) shows the page at the moment of the error: do not explore it, only look at it if it helps. The run waits until its page is closed: attach to it by "${attach}", close the page by "${command} tab-close", then diagnose the error by the summary of the run\n`;
};
