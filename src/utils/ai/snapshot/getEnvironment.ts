import {arch, availableParallelism, platform, release, totalmem} from 'node:os';

import {getE2edDirectory} from '../getE2edDirectory';

import type {AiRunEnvironment, AiState} from '../../../types/internal';

/**
 * Environment variables of agents, written to the journal (the others may have personal data and tokens).
 */
const agentVariableNames: readonly string[] = [
  'AI_AGENT',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_EFFORT',
];

const bytesInMegabyte = 1_048_576;
const e2edVariableNameStart = 'E2ED_';
const hiddenValue = '<hidden>';
const secretNameRegExp = /AUTH|COOKIE|CREDENTIAL|KEY|PASS|SECRET|TOKEN|USER/i;

const getVariables = (
  getIsIncluded: (name: string) => boolean,
): Readonly<Record<string, string>> => {
  const variables: Record<string, string> = {};

  for (const [name, value = ''] of Object.entries(process.env)) {
    if (getIsIncluded(name)) {
      variables[name] = secretNameRegExp.test(name) ? hiddenValue : value;
    }
  }

  return variables;
};

/**
 * Get description of the environment, in which AI pipeline run is started or continued (without data from git).
 * @internal
 */
export const getEnvironment = (
  {e2edVersion, playwrightVersion}: AiState,
  isResumed: boolean,
): AiRunEnvironment => ({
  agentVariables: getVariables((name) => agentVariableNames.includes(name)),
  architecture: arch(),
  cpusCount: availableParallelism(),
  e2edDirectory: getE2edDirectory(),
  e2edVariables: getVariables((name) => name.startsWith(e2edVariableNameStart)),
  e2edVersion,
  isResumed,
  memoryInMb: Math.round(totalmem() / bytesInMegabyte),
  nodeVersion: process.version,
  operatingSystem: `${platform()} ${release()}`,
  playwrightVersion,
  time: new Date().toISOString(),
});
