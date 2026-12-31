/**
 * Environment variables with the identifier of the agent session, which agents set for the commands that they run.
 * In Claude Code all subagents have the identifier of the main session, in Codex each subagent has its own one.
 */
const variableNames = ['CLAUDE_CODE_SESSION_ID', 'CODEX_THREAD_ID'] as const;

const sessionIdRegExp = /^[\w-]+$/;

/**
 * Get identifier of the agent session (of Claude Code or Codex) that runs the current command;
 * `undefined`, if the command is not run by an agent.
 * @internal
 */
export const getAgentSessionId = (): string | undefined =>
  variableNames
    .map((name) => process.env[name])
    .find((value) => value !== undefined && sessionIdRegExp.test(value));
