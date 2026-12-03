import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

import {E2edError} from '../error';

type Options = Readonly<{filePath: string; includeStack?: readonly string[]; text: string}>;

const includeRegExp = /^\s*<!--\s*e2ed-ai\s+include:\s*(.+?)\s*-->\s*$/;

/**
 * Expands include directives (lines like `<!-- e2ed-ai include: ../docs/codeRules.md -->`)
 * in the text of AI pipeline document file: each directive is replaced by the text of the included file
 * (path is relative to the file with directive); includes are expanded recursively.
 * @internal
 */
export const expandIncludes = ({filePath, includeStack = [filePath], text}: Options): string =>
  text
    .split('\n')
    .map((line, index) => {
      const includedRelativePath = includeRegExp.exec(line)?.[1];

      if (includedRelativePath === undefined) {
        return line;
      }

      const place = `${filePath}:${index + 1}`;
      const includedPath = resolve(dirname(filePath), includedRelativePath);

      if (includeStack.includes(includedPath)) {
        throw new E2edError(
          `Cyclic include of "${includedRelativePath}" in ${place}: ${[...includeStack, includedPath].join(' -> ')}`,
        );
      }

      if (!existsSync(includedPath)) {
        throw new E2edError(
          `File "${includedRelativePath}" included in ${place} does not exist ("${includedPath}")`,
        );
      }

      return expandIncludes({
        filePath: includedPath,
        includeStack: [...includeStack, includedPath],
        text: readFileSync(includedPath, 'utf8').trimEnd(),
      });
    })
    .join('\n');
