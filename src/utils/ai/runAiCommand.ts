import {E2edError} from '../error';

import {browser} from './browser';
import {doc} from './doc';
import {help} from './help';
import {start} from './start';
import {state} from './state';
import {test} from './test';

type Subcommand = (args: readonly string[]) => Promise<number> | number;

const subcommands: Readonly<Record<string, Subcommand>> = {browser, doc, help, start, state, test};

/**
 * Runs `e2ed-ai` command with arguments; returns exit code.
 * Errors are printed to stderr (only their messages, without stack traces).
 * @internal
 */
export const runAiCommand = async (args: readonly string[]): Promise<number> => {
  const [subcommandName = 'help', ...subcommandArgs] = args;

  try {
    const subcommand = subcommands[subcommandName];

    if (subcommand === undefined) {
      throw new E2edError(
        `Unknown subcommand ${JSON.stringify(subcommandName)}; subcommands: ${Object.keys(subcommands).join(', ')} (see "e2ed-ai help")`,
      );
    }

    const exitCode = await subcommand(subcommandArgs);

    return exitCode;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    process.stderr.write(`e2ed-ai ${subcommandName}: ${message}\n`);

    return 1;
  }
};
