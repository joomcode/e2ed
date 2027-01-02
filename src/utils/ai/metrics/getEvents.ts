import type {AiJournalEvent, AiJournalEventCommonFields} from '../../../types/internal';

type EventName = AiJournalEvent['event'];

type EventByName<Name extends EventName> = AiJournalEventCommonFields &
  Extract<AiJournalEvent, Readonly<{event: Name}>>;

/**
 * Get events of the journal with the specified name.
 * @internal
 */
export const getEvents = <Name extends EventName>(
  events: readonly AiJournalEvent[],
  name: Name,
): readonly EventByName<Name>[] =>
  events.filter((event): event is EventByName<Name> => event.event === name);
