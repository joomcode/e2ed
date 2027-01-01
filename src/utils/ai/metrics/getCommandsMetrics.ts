import {getEnvArgs} from '../getEnvArgs';

import {getEvents} from './getEvents';

import type {AiCommandMetrics, AiCommandsMetrics, AiJournalEvent} from '../../../types/internal';

type CommandEnd = Readonly<{durationInMs: number; exitCode: number; name: string}>;

/**
 * Project script of the dev stand: it works during the whole run.
 */
const devStandScriptName = 'runLocalDevStand';

const scriptCommand = 'script';

const getScriptName = ([, ...args]: readonly string[]): string => {
  try {
    return getEnvArgs(args, true).restArgs[0] ?? '';
  } catch {
    return '';
  }
};

const getMetrics = (ends: readonly CommandEnd[]): Readonly<Record<string, AiCommandMetrics>> =>
  Object.fromEntries(
    Object.entries(Object.groupBy(ends, ({name}) => name))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, group = []]) => {
        const durationsInMs = group.map(({durationInMs}) => durationInMs);

        return [
          name,
          {
            count: group.length,
            durationInMs: durationsInMs.reduce((sum, durationInMs) => sum + durationInMs, 0),
            failedCount: group.filter(({exitCode}) => exitCode !== 0).length,
            maxDurationInMs: Math.max(...durationsInMs),
          },
        ];
      }),
  );

/**
 * Get metrics of commands `e2ed-ai` and of project scripts in AI pipeline run.
 * @internal
 */
export const getCommandsMetrics = (events: readonly AiJournalEvent[]): AiCommandsMetrics => {
  const ends = getEvents(events, 'commandEnded').map(({args, command, durationInMs, exitCode}) => ({
    durationInMs,
    exitCode,
    name: command,
    scriptName: command === scriptCommand ? getScriptName(args) : undefined,
  }));

  return {
    commands: getMetrics(ends.filter(({scriptName}) => scriptName === undefined)),
    scripts: getMetrics(
      ends.flatMap(({scriptName: name, ...end}) =>
        name === undefined || name === '' || name === devStandScriptName ? [] : {...end, name},
      ),
    ),
  };
};
