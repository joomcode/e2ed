import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join, parse} from 'node:path';

import {getAiDocumentsDirectory} from './getAiDocumentsDirectory';
import {getClaudeConfigDirectory} from './getClaudeConfigDirectory';
import {getCodexAgent} from './getCodexAgent';
import {getCodexConfigDirectory} from './getCodexConfigDirectory';
import {getInstallFiles} from './getInstallFiles';

type FileToInstall = Readonly<{path: string; text: string}>;

type Return = Readonly<{claude: readonly FileToInstall[]; codex: readonly FileToInstall[]}>;

const agentsDirectoryName = 'agents';

/**
 * Get files of AI pipeline (skills and agents) to install for Claude Code and for Codex:
 * absolute paths and texts. Skills are the same for both, and agents of Codex have their own format.
 * Codex reads skills of the user from `~/.agents/skills`, regardless of `CODEX_HOME`.
 * @internal
 */
export const getFilesToInstall = (): Return => {
  const sourceDirectory = join(getAiDocumentsDirectory(), 'install');
  const files = getInstallFiles(sourceDirectory).map((file) => ({
    file,
    text: readFileSync(join(sourceDirectory, file), 'utf8'),
  }));

  return {
    claude: files.map(({file, text}) => ({path: join(getClaudeConfigDirectory(), file), text})),
    codex: files.map(({file, text}) => {
      const {dir, name} = parse(file);

      return dir === agentsDirectoryName
        ? {
            path: join(getCodexConfigDirectory(), agentsDirectoryName, `${name}.toml`),
            text: getCodexAgent(text),
          }
        : {path: join(homedir(), '.agents', file), text};
    }),
  };
};
