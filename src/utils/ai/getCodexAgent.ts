const agentRegExp = /^---\r?\n(?<header>[\s\S]*?)\r?\n---\r?\n(?<instructions>[\s\S]*)$/;

const tomlLiteralQuotes = "'''";

/**
 * Get value of the field from the header of agent (from the line `<name>: <value>`).
 */
const getHeaderField = (header: string, name: string): string => {
  const prefix = `${name}: `;
  const line = header.split(/\r?\n/).find((headerLine) => headerLine.startsWith(prefix));
  const value = line?.slice(prefix.length).trim();

  if (value === undefined || value === '') {
    throw new Error(`Cannot find field "${name}" in the header of agent:\n${header}`);
  }

  return value;
};

/**
 * Get text of agent for Codex (TOML) by the text of the same agent for Claude Code (markdown with header).
 * Instructions of the agent are not changed.
 * @internal
 */
export const getCodexAgent = (claudeAgent: string): string => {
  const {header, instructions} = agentRegExp.exec(claudeAgent)?.groups ?? {};

  if (header === undefined || instructions === undefined) {
    throw new Error(`Cannot find header of agent:\n${claudeAgent}`);
  }

  if (instructions.includes(tomlLiteralQuotes)) {
    throw new Error(`Instructions of agent contain ${tomlLiteralQuotes}:\n${instructions}`);
  }

  // strings of JSON are valid basic strings of TOML
  return [
    `name = ${JSON.stringify(getHeaderField(header, 'name'))}`,
    `description = ${JSON.stringify(getHeaderField(header, 'description'))}`,
    `developer_instructions = ${tomlLiteralQuotes}\n${instructions}${tomlLiteralQuotes}`,
    '',
  ].join('\n');
};
