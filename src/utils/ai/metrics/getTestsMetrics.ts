import {getEvents} from './getEvents';
import {getMedian} from './getMedian';

import type {AiJournalEvent, AiState, AiTestMetrics} from '../../../types/internal';

type StateTest = Readonly<{scenario?: string; testIdentifier?: string; testPath: string}>;

const passedStatus = 'passed';

/**
 * Get tests from the state: the field `tests` is set by the orchestrator to the JSON of `generateTestStubs.mjs`
 * (`{"tests": […]}`) or to its array.
 */
const getStateTests = ({tests}: AiState): readonly StateTest[] => {
  const list = Array.isArray(tests)
    ? (tests as readonly unknown[])
    : (tests as Readonly<{tests?: unknown}> | undefined)?.tests;

  return (Array.isArray(list) ? (list as readonly Partial<StateTest>[]) : []).filter(
    (test): test is StateTest => typeof test.testPath === 'string',
  );
};

/**
 * Get metrics of tests of AI pipeline run: of the tests of its scenarios and of the other tests that were run.
 * @internal
 */
export const getTestsMetrics = (
  events: readonly AiJournalEvent[],
  state: AiState,
): readonly AiTestMetrics[] => {
  const results = getEvents(events, 'testsRunEnded')
    .filter(({isExplore}) => !isExplore)
    .flatMap(({tests}) => tests);
  const stateTests = getStateTests(state);
  const pathsOfScenarios = new Set(stateTests.map(({testPath}) => testPath));
  const otherTests = [...new Set(results.map(({filePath}) => filePath))]
    .filter((path) => !pathsOfScenarios.has(path))
    .map((testPath): StateTest => ({testPath}));

  return [...stateTests, ...otherTests].map(({scenario, testIdentifier, testPath}) => {
    const resultsOfTest = results.filter(({filePath}) => filePath === testPath);
    const durationsInMs = resultsOfTest.map(({durationInMs}) => durationInMs);

    return {
      failedCount: resultsOfTest.filter(({status}) => status !== passedStatus).length,
      lastStatus: resultsOfTest.at(-1)?.status,
      maxDurationInMs: durationsInMs.length === 0 ? undefined : Math.max(...durationsInMs),
      medianDurationInMs: getMedian(durationsInMs),
      runsCount: resultsOfTest.length,
      scenario,
      testIdentifier,
      testPath,
    };
  });
};
