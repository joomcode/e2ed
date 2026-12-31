import {existsSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';

import {getClaudeConfigDirectory} from '../getClaudeConfigDirectory';
import {getCodexConfigDirectory} from '../getCodexConfigDirectory';

type Return =
  | Readonly<{
      /**
       * `true` for Codex, `false` for Claude Code.
       */
      isCodex: boolean;
      path: string;
    }>
  | undefined;

const readDirectory = (directory: string, recursive = false): readonly string[] =>
  existsSync(directory) ? readdirSync(directory, {encoding: 'utf8', recursive}) : [];

/**
 * Finds the transcript of the agent session by its identifier: Claude Code writes it to
 * `projects/<directory of the session>/<id>.jsonl` of its configuration directory, and Codex to
 * `sessions/<YYYY>/<MM>/<DD>/rollout-<time>-<id>.jsonl`.
 * If the session has several files (its directory was changed), takes the last changed one.
 * @internal
 */
export const findTranscript = (sessionId: string): Return => {
  const claudeDirectory = join(getClaudeConfigDirectory(), 'projects');
  const claudePaths = readDirectory(claudeDirectory)
    .map((name) => join(claudeDirectory, name, `${sessionId}.jsonl`))
    .filter((path) => existsSync(path))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);

  if (claudePaths[0] !== undefined) {
    return {isCodex: false, path: claudePaths[0]};
  }

  const codexDirectory = join(getCodexConfigDirectory(), 'sessions');
  const codexName = readDirectory(codexDirectory, true).find((name) =>
    name.endsWith(`-${sessionId}.jsonl`),
  );

  return codexName === undefined
    ? undefined
    : {isCodex: true, path: join(codexDirectory, codexName)};
};
