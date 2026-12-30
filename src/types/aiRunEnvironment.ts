/**
 * Environment, in which AI pipeline run is started or continued
 * (`starts/<number>/environment.json` in the directory of the run).
 * @internal
 */
export type AiRunEnvironment = Readonly<{
  /**
   * Some environment variables of the agent (its version, effort).
   */
  agentVariables: Readonly<Record<string, string>>;
  architecture: string;
  cpusCount: number;
  e2edDirectory: string;
  /**
   * Environment variables `E2ED_…` (values of secrets are hidden).
   */
  e2edVariables: Readonly<Record<string, string>>;
  e2edVersion: string;
  /**
   * State of the working copy (absent, if it cannot be read).
   */
  git?: AiRunGitEnvironment | undefined;
  isResumed: boolean;
  memoryInMb: number;
  nodeVersion: string;
  operatingSystem: string;
  playwrightVersion: string;
  time: string;
}>;

/**
 * State of the working copy, in which AI pipeline run is started or continued.
 * @internal
 */
export type AiRunGitEnvironment = Readonly<{
  branch: string;
  /**
   * Paths of files of the repository changed outside the project (relative to the root of the repository).
   */
  changedFilesOutsideProject: readonly string[];
  commit: string;
}>;
