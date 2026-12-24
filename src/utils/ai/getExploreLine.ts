import {STOPPED_BEFORE_STEP_MESSAGE_START} from './constants';

type Options = Readonly<{
  aiRunId: string;
  line: string;
  /**
   * Name of the step before which tests are stopped (the value of the flag `--stop-before-step`), if any.
   */
  stopBeforeStep: string | undefined;
  /**
   * Names of the tests to explore (passed or stopped before the step), whose browsers were not published yet.
   */
  testsToExplore: Set<string>;
}>;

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
 * Get line about status of test or about its browser bound for exploration,
 * by the line of e2ed output (or `undefined`, if the line is not about them).
 * Updates `testsToExplore`: a passed or stopped test is added, a test with a line about its browser is removed.
 * @internal
 */
export const getExploreLine = ({
  aiRunId,
  line,
  stopBeforeStep,
  testsToExplore,
}: Options): string | undefined => {
  const statusMatch = statusMessageRegExp.exec(line);

  if (statusMatch !== null) {
    const [, name = '', status, errorJson = '""'] = statusMatch;
    const error = String(JSON.parse(errorJson));

    if (error.startsWith(STOPPED_BEFORE_STEP_MESSAGE_START)) {
      testsToExplore.add(name);

      return `Test "${name}" stopped before step "${stopBeforeStep}"\n`;
    }

    if (status === 'passed') {
      testsToExplore.add(name);

      return stopBeforeStep === undefined
        ? `Test "${name}" passed\n`
        : `Test "${name}" passed: it has no step "${stopBeforeStep}", so it was not stopped (copy the name of the step from the test)\n`;
    }

    return `Test "${name}" ${status}${error === '' ? '' : `: ${error}`}\n`;
  }

  const notBoundMatch = notBoundMessageRegExp.exec(line);

  if (notBoundMatch !== null) {
    const [, name = '', errorJson = '""'] = notBoundMatch;

    testsToExplore.delete(name);

    return getNotPublishedLine(name, String(JSON.parse(errorJson)));
  }

  const bindMatch = bindMessageRegExp.exec(line);

  if (bindMatch === null) {
    return undefined;
  }

  const [, name = '', status, bindName] = bindMatch;
  const attach = `e2ed-ai browser ${aiRunId} attach ${bindName}`;
  const command = `e2ed-ai browser ${aiRunId} -s=${bindName}`;

  if (testsToExplore.delete(name)) {
    return `Browser of test "${name}" is ready for exploration: attach to it by "${attach}", then run playwright-cli commands by "${command} <command>"\n`;
  }

  return `Browser of test "${name}" (${status}) shows the page at the moment of the error: do not explore it, only look at it if it helps. The run waits until its page is closed: attach to it by "${attach}", close the page by "${command} tab-close", then diagnose the error by the summary of the run\n`;
};
