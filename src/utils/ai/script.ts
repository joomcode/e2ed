import {getAiRunDirectory} from './getAiRunDirectory';
import {getEnvArgs} from './getEnvArgs';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectScriptPath} from './getProjectScriptPath';
import {runProjectScript} from './runProjectScript';

/**
 * Subcommand `e2ed-ai script <aiRunId> [--env <NAME>=<value>]... <name> [arguments of the script...]`:
 * runs the project script `autotests/scripts/<name>.mjs` with these environment variables and arguments.
 * @internal
 */
export const script = async (args: readonly string[]): Promise<number> => {
  const [aiRunId, ...argsAfterRunId] = args;
  const {env, restArgs} = getEnvArgs(argsAfterRunId, true);
  const [scriptName, ...scriptArgs] = restArgs;

  if (scriptName === undefined) {
    throw new Error(
      'Usage: e2ed-ai script <aiRunId> [--env <NAME>=<value>]... <name> [arguments of the script...] (see "e2ed-ai help script")',
    );
  }

  const projectDirectory = getProjectDirectory(process.cwd());
  const runDirectory = getAiRunDirectory(projectDirectory, aiRunId);
  const scriptPath = getProjectScriptPath(projectDirectory, scriptName);

  Object.assign(process.env, env);

  const exitCode = await runProjectScript({
    args: scriptArgs,
    projectDirectory,
    runDirectory,
    scriptName,
    scriptPath,
  });

  return exitCode ?? 1;
};
