import {getEnvArgs} from './getEnvArgs';
import {getNormalizedStepName} from './getNormalizedStepName';

type Return = Readonly<{
  aiRunId: string;
  env: Readonly<Record<string, string>>;
  isExplore: boolean;
  stopBeforeStep: string | undefined;
  testFiles: readonly string[];
}>;

const exploreFlag = '--explore';
const stopBeforeStepFlag = '--stop-before-step';

/**
 * Get parsed arguments of subcommand `e2ed-ai test`.
 * @internal
 */
export const getTestArgs = (args: readonly string[]): Return => {
  const {env, restArgs} = getEnvArgs(args);
  const flagIndex = restArgs.indexOf(stopBeforeStepFlag);
  const stopBeforeStep = flagIndex === -1 ? undefined : restArgs[flagIndex + 1];
  const argsWithoutStep = restArgs.filter(
    (_arg, index) => flagIndex === -1 || (index !== flagIndex && index !== flagIndex + 1),
  );
  const isExplore = argsWithoutStep.includes(exploreFlag);

  if (flagIndex !== -1) {
    if (stopBeforeStep === undefined || getNormalizedStepName(stopBeforeStep) === '') {
      throw new Error(`Flag "${stopBeforeStepFlag}" requires the name of a step after it`);
    }

    if (!isExplore) {
      throw new Error(`Flag "${stopBeforeStepFlag}" works only together with "${exploreFlag}"`);
    }
  }

  const [aiRunId, ...testFiles] = argsWithoutStep.filter((arg) => arg !== exploreFlag);

  if (aiRunId === undefined || testFiles.length === 0) {
    throw new Error(
      `Usage: e2ed-ai test <aiRunId> [--env <NAME>=<value>]... [${exploreFlag} [${stopBeforeStepFlag} '<step name>']] <test files or globs...> (see "e2ed-ai help test")`,
    );
  }

  return {aiRunId, env, isExplore, stopBeforeStep, testFiles};
};
