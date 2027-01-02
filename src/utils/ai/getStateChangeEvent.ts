import type {AiJournalEventData, AiState} from '../../types/internal';

const fieldsWithPreviousValue: readonly string[] = ['phase', 'status'];

/**
 * Get function that returns event of the journal about the change of one field of AI pipeline run state:
 * with the new value, or with the added item for action `append`.
 * @internal
 */
export const getStateChangeEvent =
  (action: string, field: string) =>
  (newState: AiState, previousState: AiState): AiJournalEventData => {
    const newValue = newState[field];

    return {
      action,
      event: 'stateChanged',
      field,
      previousValue: fieldsWithPreviousValue.includes(field) ? previousState[field] : undefined,
      value:
        action === 'append' && Array.isArray(newValue) ? (newValue.at(-1) as unknown) : newValue,
    };
  };
