/**
 * Work of the agents (of the orchestrator and its subagents) in AI pipeline run, by their transcripts.
 * @internal
 */
export type AiAgentsMetrics = Readonly<{
  /**
   * All agents in the order of their starts.
   */
  agents: readonly AiAgentMetrics[];
  byModel: Readonly<Record<string, AiTokens>>;
  /**
   * Tokens by the phases in which the agents got the answers of the model.
   */
  byPhase: Readonly<Record<string, AiTokens>>;
  byRole: Readonly<Record<string, AiRoleMetrics>>;
  /**
   * Number of runs of the reviewer.
   */
  reviewsCount: number;
  total: AiTokens;
}>;

/**
 * Work of one agent.
 * @internal
 */
export type AiAgentMetrics = Readonly<{
  /**
   * Number of compactions of the context.
   */
  compactionsCount: number;
  /**
   * Calls of tools that were not allowed.
   */
  deniedToolCallsCount: number;
  /**
   * Description of the task that the orchestrator gave to the subagent.
   */
  description: string | undefined;
  durationInMs: number;
  failedToolCallsCount: number;
  /**
   * Phase in which the agent started.
   */
  phase: string;
  /**
   * `orchestrator` or the name of the subagent (like `e2ed-ai-implementer`).
   */
  role: string;
  startedAt: string;
  tokens: AiTokens;
  toolCallsCount: number;
  /**
   * Transcript of the agent, relative to the directory of transcripts.
   */
  transcript: string;
}>;

/**
 * Work of all agents with one role.
 * @internal
 */
export type AiRoleMetrics = Readonly<{
  agentsCount: number;
  /**
   * Sum of the durations of the agents (they may work at the same time).
   */
  durationInMs: number;
  tokens: AiTokens;
}>;

/**
 * Tokens of the model.
 * @internal
 */
export type AiTokens = Readonly<{
  cacheRead: number;
  cacheWrite: number;
  /**
   * Input tokens without the cached ones.
   */
  input: number;
  /**
   * Number of answers of the model.
   */
  modelCalls: number;
  output: number;
}>;

/**
 * Data of one answer of the model from the transcript of an agent.
 * @internal
 */
export type AiModelCall = Readonly<{model: string; time: string; tokens: AiTokens}>;

/**
 * Data from the transcript of one agent, from which its metrics are calculated.
 * @internal
 */
export type AiTranscriptData = Readonly<{
  compactionsCount: number;
  deniedToolCallsCount: number;
  endedAt: string;
  failedToolCallsCount: number;
  modelCalls: readonly AiModelCall[];
  /**
   * Role of the subagent, if it is written in the transcript itself (in Codex).
   */
  role: string | undefined;
  startedAt: string;
  toolCallsCount: number;
}>;
