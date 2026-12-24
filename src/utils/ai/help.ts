import {helpTexts} from './helpTexts';

const commonHelp = `e2ed-ai: command of e2ed for AI agents: for AI pipeline and for work with tests outside it (see "e2ed-ai doc").
Run it from any directory inside the project (the project is the directory with "autotests" directory):
  node -e "require('e2ed/bin/ai')" -- <subcommand> [arguments...]
Subcommands:`;

/**
 * Subcommand `e2ed-ai help [subcommand]`: prints help for all subcommands or for one subcommand.
 * @internal
 */
export const help = (args: readonly string[]): number => {
  const [subcommand, ...restArgs] = args;

  if (restArgs.length > 0) {
    throw new Error('Usage: e2ed-ai help [subcommand]');
  }

  if (subcommand === undefined) {
    process.stdout.write(`${commonHelp}\n\n${Object.values(helpTexts).join('\n\n')}\n`);

    return 0;
  }

  const text = helpTexts[subcommand];

  if (text === undefined) {
    throw new Error(
      `Unknown subcommand ${JSON.stringify(subcommand)}; subcommands: ${Object.keys(helpTexts).join(', ')}`,
    );
  }

  process.stdout.write(`${text}\n`);

  return 0;
};
