import {formatDuration, formatNumber, formatTable} from './format';

import type {AiAgentsMetrics, AiTokens} from '../../../types/internal';

const getTokensCells = ({
  cacheRead,
  cacheWrite,
  input,
  modelCalls,
  output,
}: AiTokens): readonly string[] => [
  String(modelCalls),
  ...[output, input, cacheWrite, cacheRead].map(formatNumber),
];

/**
 * Get text about the work of agents for `metrics.md`.
 * @internal
 */
export const getAgentsText = ({
  agents,
  byModel,
  byRole,
  reviewsCount,
  total,
}: AiAgentsMetrics): string => {
  const getSum = (
    key: 'compactionsCount' | 'deniedToolCallsCount' | 'failedToolCallsCount',
  ): number => agents.reduce((sum, agent) => sum + agent[key], 0);

  return [
    formatTable(
      ['Role', 'Agents', 'Time', 'Model calls', 'Output', 'Input', 'Cache write', 'Cache read'],
      [
        ...Object.entries(byRole).map(([role, {agentsCount, durationInMs, tokens}]) => [
          role,
          agentsCount,
          formatDuration(durationInMs),
          ...getTokensCells(tokens),
        ]),
        ['total', agents.length, '-', ...getTokensCells(total)],
      ],
    ),
    [
      `- Models: ${Object.keys(byModel).sort().join(', ')}`,
      `- Reviews: ${reviewsCount}`,
      `- Compactions of the context: ${getSum('compactionsCount')}`,
      `- Failed calls of tools: ${getSum('failedToolCallsCount')}, not allowed: ${getSum('deniedToolCallsCount')}`,
    ].join('\n'),
  ].join('\n\n');
};
