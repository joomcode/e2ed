import {spawn} from 'node:child_process';

import {openScriptLog} from './openScriptLog';
import {watchParentProcess} from './watchParentProcess';

import type {Readable} from 'node:stream';

type Options = Readonly<{
  args: readonly string[];
  projectDirectory: string;
  runDirectory: string;
  scriptName: string;
  scriptPath: string;
}>;

const signals = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;

const ignoreError = (): void => {};

/**
 * Runs the project script by Node.js (without a shell) from the project directory; its output is printed as is
 * and is written to the log in the directory of AI pipeline run.
 * Resolves with exit code of the script (`null`, if the script was killed by signal).
 * Rejects when the parent process (the agent session) is gone. The script is not killed then:
 * a long-lived one (the dev stand) sees that its own parent is gone and stops itself softly.
 * @internal
 */
export const runProjectScript = ({
  args,
  projectDirectory,
  runDirectory,
  scriptName,
  scriptPath,
}: Options): Promise<number | null> => {
  const log = openScriptLog(runDirectory, scriptName);
  const scriptProcess = spawn(process.execPath, [scriptPath, ...args], {
    cwd: projectDirectory,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const pipeOutput = (source: Readable, target: NodeJS.WriteStream): void => {
    // The output may be lost when the parent process (the agent session) is gone.
    target.on('error', ignoreError);

    source.on('data', (data: Buffer) => {
      log.write(data);
      target.write(data);
    });
  };

  pipeOutput(scriptProcess.stdout, process.stdout);
  pipeOutput(scriptProcess.stderr, process.stderr);

  const forwardSignal = (signal: NodeJS.Signals): void => {
    scriptProcess.kill(signal);
  };

  for (const signal of signals) {
    process.on(signal, forwardSignal);
  }

  return new Promise((resolve, reject) => {
    const stopWatchingParent = watchParentProcess((parentPid) => {
      scriptProcess.unref();
      scriptProcess.stdout.destroy();
      scriptProcess.stderr.destroy();

      reject(new Error(`the parent process ${parentPid} (the agent session) is gone`));
    });

    scriptProcess.on('error', reject);
    scriptProcess.on('close', (exitCode) => {
      stopWatchingParent();

      for (const signal of signals) {
        process.off(signal, forwardSignal);
      }

      log.end(() => resolve(exitCode));
    });
  });
};
