import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

import {ORCHESTRATOR_ROLE} from './constants';
import {readClaudeTranscript} from './readClaudeTranscript';
import {readCodexTranscript} from './readCodexTranscript';
import {getSumOfTokens} from './tokens';

import type {
  AiAgentMetrics,
  AiAgentsMetrics,
  AiModelCall,
  AiPhaseVisit,
  AiTokens,
} from '../../../types/internal';

type Agent = Readonly<{metrics: AiAgentMetrics; modelCalls: readonly AiModelCall[]}>;

const reviewerRole = 'e2ed-ai-reviewer';
const transcriptEnd = '.jsonl.gz';

const readCompressedFile = (path: string): string => String(gunzipSync(readFileSync(path)));

/**
 * Get phase of AI pipeline run at the specified time (ISO, UTC).
 */
const getPhase = (phases: readonly AiPhaseVisit[], time: string): string =>
  (phases.findLast(({startedAt}) => startedAt <= time) ?? phases[0])?.phase ?? '';

const readAgent = (
  transcriptsDirectory: string,
  transcript: string,
  phases: readonly AiPhaseVisit[],
): Agent => {
  const path = join(transcriptsDirectory, transcript);
  const lines = readCompressedFile(path).split('\n').filter(Boolean);
  // all records of Codex have a payload
  const isCodex = 'payload' in (JSON.parse(lines[0] ?? '{}') as object);
  const {endedAt, modelCalls, role, startedAt, ...counts} = (
    isCodex ? readCodexTranscript : readClaudeTranscript
  )(lines);
  const descriptionPath = `${path.slice(0, -transcriptEnd.length)}.meta.json.gz`;
  const {agentType, description} = existsSync(descriptionPath)
    ? (JSON.parse(readCompressedFile(descriptionPath)) as Readonly<{
        agentType?: string;
        description?: string;
      }>)
    : {};

  return {
    metrics: {
      ...counts,
      description,
      durationInMs: startedAt === '' ? 0 : Date.parse(endedAt) - Date.parse(startedAt),
      phase: getPhase(phases, startedAt),
      role: role ?? agentType ?? ORCHESTRATOR_ROLE,
      startedAt,
      tokens: getSumOfTokens(modelCalls.map(({tokens}) => tokens)),
      transcript,
    },
    modelCalls,
  };
};

const getTokensBy = (
  modelCalls: readonly AiModelCall[],
  getKey: (modelCall: AiModelCall) => string,
): Readonly<Record<string, AiTokens>> =>
  Object.fromEntries(
    Object.entries(Object.groupBy(modelCalls, getKey)).map(([key, group = []]) => [
      key,
      getSumOfTokens(group.map(({tokens}) => tokens)),
    ]),
  );

/**
 * Get metrics of the work of agents in AI pipeline run by the collected transcripts;
 * `undefined`, if there are no transcripts.
 * @internal
 */
export const getAgentsMetrics = (
  runDirectory: string,
  phases: readonly AiPhaseVisit[],
): AiAgentsMetrics | undefined => {
  const transcriptsDirectory = join(runDirectory, 'transcripts');
  const transcripts = existsSync(transcriptsDirectory)
    ? readdirSync(transcriptsDirectory, {encoding: 'utf8', recursive: true}).filter((name) =>
        name.endsWith(transcriptEnd),
      )
    : [];

  if (transcripts.length === 0) {
    return undefined;
  }

  const agents = transcripts
    .map((transcript) => readAgent(transcriptsDirectory, transcript, phases))
    .sort((a, b) => a.metrics.startedAt.localeCompare(b.metrics.startedAt));
  const modelCalls = agents.flatMap((agent) => agent.modelCalls);
  const list = agents.map(({metrics}) => metrics);

  return {
    agents: list,
    byModel: getTokensBy(modelCalls, ({model}) => model),
    byPhase: getTokensBy(modelCalls, ({time}) => getPhase(phases, time)),
    byRole: Object.fromEntries(
      Object.entries(Object.groupBy(list, ({role}) => role)).map(([role, group = []]) => [
        role,
        {
          agentsCount: group.length,
          durationInMs: group.reduce((sum, {durationInMs}) => sum + durationInMs, 0),
          tokens: getSumOfTokens(group.map(({tokens}) => tokens)),
        },
      ]),
    ),
    reviewsCount: list.filter(({role}) => role === reviewerRole).length,
    total: getSumOfTokens(list.map(({tokens}) => tokens)),
  };
};
