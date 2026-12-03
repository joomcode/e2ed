import {homedir} from 'node:os';
import {join, resolve} from 'node:path';

/**
 * Get absolute path to the configuration directory of Claude Code
 * (`CLAUDE_CONFIG_DIR`, if it is set, and `~/.claude` otherwise).
 * @internal
 */
export const getClaudeConfigDirectory = (): string => {
  const configDirectory = process.env['CLAUDE_CONFIG_DIR'];

  return configDirectory === undefined || configDirectory === ''
    ? join(homedir(), '.claude')
    : resolve(configDirectory);
};
