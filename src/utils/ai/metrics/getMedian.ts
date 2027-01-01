/**
 * Get median of numbers (`undefined`, if there are no numbers).
 * @internal
 */
export const getMedian = (numbers: readonly number[]): number | undefined => {
  const sortedNumbers = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sortedNumbers.length / 2);
  const upper = sortedNumbers[middle];

  if (upper === undefined || sortedNumbers.length % 2 === 1) {
    return upper;
  }

  return Math.round((upper + (sortedNumbers[middle - 1] ?? upper)) / 2);
};
