import {ORCHESTRATOR_ROLE} from './constants';
import {formatDuration, formatNumber, formatTable} from './format';

import type {AiRunMetrics} from '../../../types/internal';

/**
 * Get table of phases of AI pipeline run with the time, tests runs, subagents, tokens and changes of each phase.
 * @internal
 */
export const getPhasesTable = ({agents, changes, testsRuns, time}: AiRunMetrics): string => {
  const names = [...new Set(time.phases.map(({phase}) => phase))];

  return formatTable(
    [
      'Phase',
      'Visits',
      'Work time',
      'Tests runs',
      'Subagents started',
      'Output tokens',
      'Changed lines',
    ],
    names.map((name) => {
      const visits = time.phases.filter(({phase}) => phase === name);
      const patches = changes?.byPatches.filter(({phase}) => phase === name) ?? [];

      return [
        name,
        visits.length,
        formatDuration(visits.reduce((sum, {workInMs}) => sum + workInMs, 0)),
        testsRuns?.runs.filter(({phase}) => phase === name).length ?? '-',
        agents?.agents.filter(({phase, role}) => phase === name && role !== ORCHESTRATOR_ROLE)
          .length ?? '-',
        formatNumber(agents?.byPhase[name]?.output ?? 0),
        patches.reduce((sum, {addedLines, removedLines}) => sum + addedLines + removedLines, 0),
      ];
    }),
  );
};
