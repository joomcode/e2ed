import {homedir} from 'node:os';
import {join, resolve} from 'node:path';

/**
 * Get absolute path to the configuration directory of Codex
 * (`CODEX_HOME`, if it is set, and `~/.codex` otherwise).
 * @internal
 */
export const getCodexConfigDirectory = (): string => {
  const configDirectory = process.env['CODEX_HOME'];

  return configDirectory === undefined || configDirectory === ''
    ? join(homedir(), '.codex')
    : resolve(configDirectory);
};
