/**
 * Max size of file name in bytes (UTF-8): file systems usually limit file name to 255 bytes,
 * and the rest is left for suffixes (index, extension).
 */
const maxSizeInBytes = 200;

/**
 * File name for text without letters and digits.
 */
const defaultFileName = 'test';

/**
 * File names reserved in Windows (case insensitive, with any extension).
 */
const reservedFileNames: readonly string[] = [
  'aux',
  'con',
  'nul',
  'prn',
  ...['com', 'lpt'].flatMap((prefix) =>
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => `${prefix}${digit}`),
  ),
];

const graphemeSegmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

/**
 * Splits text to words: by any characters except letters, combining marks and digits,
 * and inside words by case boundaries (`iPhone` -> `i`, `Phone`; `HTMLPage` -> `HTML`, `Page`).
 */
const getWords = (text: string): readonly string[] =>
  text
    .normalize('NFC')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .flatMap((word) => word.split(/(?<=[\p{Ll}\p{N}])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u))
    .filter((word) => word !== '');

/**
 * Get word in camelCase form (first word in lower case, other words are capitalized).
 */
const getCamelCaseWord = (word: string, isFirstWord: boolean): string => {
  const lowerCaseWord = word.toLowerCase();

  if (isFirstWord) {
    return lowerCaseWord;
  }

  const [firstGrapheme = ''] = Array.from(
    graphemeSegmenter.segment(lowerCaseWord),
    ({segment}) => segment,
  );

  return `${firstGrapheme.toUpperCase()}${lowerCaseWord.slice(firstGrapheme.length)}`;
};

/**
 * Get the longest prefix of text (by whole graphemes) that fits in `maxPrefixSizeInBytes` in UTF-8.
 */
const getPrefixBySize = (text: string, maxPrefixSizeInBytes: number): string => {
  let prefix = '';
  let prefixSizeInBytes = 0;

  for (const {segment} of graphemeSegmenter.segment(text)) {
    const segmentSizeInBytes = Buffer.byteLength(segment);

    if (prefixSizeInBytes + segmentSizeInBytes > maxPrefixSizeInBytes) {
      break;
    }

    prefix += segment;
    prefixSizeInBytes += segmentSizeInBytes;
  }

  return prefix;
};

/**
 * Get file name (without extension) in camelCase from arbitrary text (for example, from test name).
 * Keeps only letters, combining marks and digits of all scripts, so the name is valid
 * in all common file systems; splits text to words by all other characters and by case boundaries.
 * The name is limited to `maxSizeInBytes` bytes in UTF-8 (whole words are kept while they fit,
 * a too long first word is cut by graphemes), never matches the names reserved in Windows
 * and is not empty (`defaultFileName` for text without letters and digits).
 * The function is pure and deterministic: the same text always gives the same name.
 */
export const getCamelCaseFileName = (text: string): string => {
  let fileName = '';
  let fileNameSizeInBytes = 0;

  for (const word of getWords(text)) {
    const camelCaseWord = getCamelCaseWord(word, fileName === '');
    const wordSizeInBytes = Buffer.byteLength(camelCaseWord);

    if (fileNameSizeInBytes + wordSizeInBytes <= maxSizeInBytes) {
      fileName += camelCaseWord;
      fileNameSizeInBytes += wordSizeInBytes;

      continue;
    }

    if (fileName === '') {
      fileName = getPrefixBySize(camelCaseWord, maxSizeInBytes);
    }

    break;
  }

  if (fileName === '') {
    return defaultFileName;
  }

  if (reservedFileNames.includes(fileName.toLowerCase())) {
    return `${fileName}_`;
  }

  return fileName;
};
