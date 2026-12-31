import {createReadStream, createWriteStream, mkdirSync, renameSync} from 'node:fs';
import {dirname} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';

type Options = Readonly<{
  /**
   * Size of the source file in bytes (the agent may add new data to the file, while it is being read).
   */
  size: number;
  sourcePath: string;
  startOffset: number;
  targetPath: string;
}>;

/**
 * Writes the part of the source file from the start offset to the compressed file (gzip), through temporary file.
 * @internal
 */
export const writeCompressedFile = async ({
  size,
  sourcePath,
  startOffset,
  targetPath,
}: Options): Promise<void> => {
  const temporaryPath = `${targetPath}.tmp`;

  mkdirSync(dirname(targetPath), {recursive: true});

  await pipeline(
    createReadStream(sourcePath, {end: Math.max(size - 1, 0), start: startOffset}),
    createGzip(),
    createWriteStream(temporaryPath),
  );

  renameSync(temporaryPath, targetPath);
};
