import type {LiteReport} from '../../types/internal';

/**
 * Get lines of summary of AI pipeline tests run for global errors and warnings of the pack:
 * the first line of each with its kind, the next lines of a multiline text with indentation.
 * @internal
 */
export const getPackProblemsLines = ({errors, warnings}: LiteReport): readonly string[] =>
  [
    ...errors.map((text) => ['Pack error', text] as const),
    ...warnings.map((text) => ['Pack warning', text] as const),
  ].flatMap(([kind, text]) => {
    const [firstLine = '', ...restLines] = text.split('\n');

    return [`${kind}: ${firstLine}`, ...restLines.map((line) => (line === '' ? '' : `  ${line}`))];
  });
