import {createReadStream} from 'node:fs';

type Line = Readonly<{
  /**
   * Offset of the start of the line in the file (in bytes).
   */
  offset: number;
  text: Buffer;
}>;

const lineFeed = '\n'.charCodeAt(0);

/**
 * Reads lines of the file one by one, with their offsets (the last line without a line feed is not complete, so it is skipped).
 * Lines are separated only by the line feed: JSON strings may contain other line separators (`readline` breaks lines by them).
 * @internal
 */
export async function* readLines(path: string): AsyncGenerator<Line, void> {
  let chunkOffset = 0;
  let lineOffset = 0;
  let lineParts: Buffer[] = [];

  for await (const chunk of createReadStream(path) as AsyncIterable<Buffer>) {
    let start = 0;
    let end = chunk.indexOf(lineFeed);

    while (end !== -1) {
      yield {offset: lineOffset, text: Buffer.concat([...lineParts, chunk.subarray(start, end)])};

      lineParts = [];
      start = end + 1;
      lineOffset = chunkOffset + start;
      end = chunk.indexOf(lineFeed, start);
    }

    lineParts.push(chunk.subarray(start));
    chunkOffset += chunk.length;
  }
}
