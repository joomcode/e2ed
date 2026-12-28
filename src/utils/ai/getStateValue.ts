import {readFileSync} from 'node:fs';

type Return = Readonly<{restArgs: readonly string[]; value: string | undefined}>;

const byteOrderMark = '\uFEFF';
const fileFlag = '--file';

/**
 * Get value of a field of AI pipeline run state from arguments of `e2ed-ai state`:
 * the argument itself, or the content of the file with flag `--file <path>`
 * (relative to the current directory; without spaces and line breaks at the ends).
 * @internal
 */
export const getStateValue = (args: readonly string[]): Return => {
  const [value, ...restArgs] = args;

  if (value !== fileFlag) {
    return {restArgs, value};
  }

  const [filePath, ...argsAfterFile] = restArgs;

  if (filePath === undefined) {
    throw new Error(`Flag "${fileFlag}" requires the path to the file with the value after it`);
  }

  const text = readFileSync(filePath, 'utf8');

  return {
    restArgs: argsAfterFile,
    value: (text.startsWith(byteOrderMark) ? text.slice(byteOrderMark.length) : text).trim(),
  };
};
