import {getHash} from './getHash';

/**
 * Max size of safe file name in bytes (UTF-8): file systems usually limit file name to 255 bytes,
 * and the rest is left for suffixes (index, extension).
 */
const maxSizeInBytes = 200;
const hashLength = 8;

/**
 * Get file name (or part of file name) that is valid in all common file systems from arbitrary text.
 * Keeps letters, combining marks and digits of all scripts and `-`, `.`, `_`, `~`,
 * replaces other characters with `_` (and leading dot, to not create hidden files).
 * If the result is longer than `maxSizeInBytes`, truncates it and adds a hash of the text.
 */
export const getSafeFileName = (text: string): string => {
  const safeName = text
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}\-._~]/gu, '_')
    .replace(/^\./, '_');

  if (Buffer.byteLength(safeName) <= maxSizeInBytes) {
    return safeName;
  }

  const suffix = `~${getHash(text, hashLength)}`;
  const maxPrefixSizeInBytes = maxSizeInBytes - Buffer.byteLength(suffix);

  let prefix = '';
  let prefixSizeInBytes = 0;

  for (const char of safeName) {
    const charSizeInBytes = Buffer.byteLength(char);

    if (prefixSizeInBytes + charSizeInBytes > maxPrefixSizeInBytes) {
      break;
    }

    prefix += char;
    prefixSizeInBytes += charSizeInBytes;
  }

  return `${prefix}${suffix}`;
};
