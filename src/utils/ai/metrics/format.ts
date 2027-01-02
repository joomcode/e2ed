const hundred = 100;
const million = 1_000_000;
const msInSecond = 1_000;
const secondsInMinute = 60;
const thousand = 1_000;

/**
 * Get short text of a duration, like `350ms`, `12.3s`, `12m 3s` or `1h 5m` (`-`, if there is none).
 * @internal
 */
export const formatDuration = (durationInMs: number | undefined): string => {
  if (durationInMs === undefined) {
    return '-';
  }

  if (durationInMs < msInSecond) {
    return `${Math.round(durationInMs)}ms`;
  }

  const seconds = Math.round(durationInMs / msInSecond);

  if (seconds < secondsInMinute) {
    return `${(durationInMs / msInSecond).toFixed(1)}s`;
  }

  const minutes = Math.floor(seconds / secondsInMinute);

  return minutes < secondsInMinute
    ? `${minutes}m ${seconds % secondsInMinute}s`
    : `${Math.floor(minutes / secondsInMinute)}h ${minutes % secondsInMinute}m`;
};

/**
 * Get short text of a big number, like `950`, `12.3k` or `1.25M`.
 * @internal
 */
export const formatNumber = (value: number): string => {
  if (value < thousand) {
    return String(value);
  }

  return value < million
    ? `${(value / thousand).toFixed(1)}k`
    : `${Math.round((value / million) * hundred) / hundred}M`;
};

/**
 * Get markdown table (an empty string, if there are no rows).
 * @internal
 */
export const formatTable = (
  header: readonly string[],
  rows: readonly (readonly (number | string)[])[],
): string => {
  if (rows.length === 0) {
    return '';
  }

  return [header, header.map(() => '---'), ...rows]
    .map((cells) => `| ${cells.map((cell) => String(cell).replaceAll('|', '\\|')).join(' | ')} |`)
    .join('\n');
};
