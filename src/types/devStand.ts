import type {ChildProcess} from 'node:child_process';

/**
 * Content of the file `devStand.json` in the directory of AI pipeline run: the dev stand that this run uses
 * (its own one, or the dev stand of another run with the same URL and description).
 * @internal
 */
export type DevStandInfo = Readonly<{
  aiRunId: string;
  description: string | undefined;
  /**
   * Path to the log of the dev stand, relative to the project directory.
   */
  logPath: string;
  /**
   * Identifier of the process of the dev stand (absent, if it is stopped).
   */
  pid?: number | undefined;
  ports: readonly number[];
  serverPid?: number | undefined;
  startedAt: string;
  url: string;
}>;

/**
 * Line of the output of the server of the dev stand (`getDevStandLog` from `e2ed/utils/ai/devStand`).
 */
export type DevStandLogLine = Readonly<{
  /**
   * `true`, if the line was written during a tests run (`e2ed-ai test`) of AI pipeline run.
   */
  isInTestsRun: boolean;
  /**
   * Number of the start of the server in the log (from 1): it changes when the server is started again.
   */
  serverStart: number;
  /**
   * Text of the line as the server printed it, but without colors.
   */
  text: string;
  /**
   * Time of the line (ISO, UTC).
   */
  time: string;
}>;

/**
 * Options of the dev stand of AI pipeline (`runDevStand` from `e2ed/utils/ai/devStand`).
 */
export type DevStandOptions = Readonly<{
  /**
   * Identifier of AI pipeline run: the log `devStand.log` and the file `devStand.json` are written
   * to the directory of this run.
   */
  aiRunId: string;
  /**
   * Arguments of the command of the server.
   */
  args?: readonly string[];
  /**
   * Command of the server: the server process itself (it gets `SIGTERM` on stop and should stop its children).
   */
  command: string;
  /**
   * Working directory of the server, inside the project (the directory with `autotests`).
   */
  cwd: string;
  /**
   * Short description of what distinguishes this dev stand from others at the same URL (for example, its backend).
   * It is printed in the lines of the dev stand; the working dev stand of another run with the same URL
   * and description is used instead of starting a new one.
   */
  description?: string;
  /**
   * Environment variables of the server (by default, the environment of the current process).
   */
  env?: Readonly<Record<string, string | undefined>>;
  /**
   * Maximum number of attempts to start the server (by default, 2 with `repair` and 1 without it).
   */
  maxAttempts?: number;
  /**
   * Ports of the server: a busy port means that another dev stand (or another program) is already working.
   */
  ports: readonly number[];
  /**
   * Checks of readiness of the server, one after another; the server is ready when all of them pass.
   */
  readinessChecks: readonly DevStandReadinessCheck[];
  /**
   * Repair after a failed attempt (for example, installation and build of dependencies): returns `true`
   * if the repair succeeded. Its commands are never interrupted, even when the dev stand is stopped.
   */
  repair?: DevStandRepair;
  /**
   * Run the command of the server in a shell (`shell` option of `spawn`).
   */
  shell?: boolean;
  /**
   * URL of the application on the dev stand (for the lines `starting` and `ready`).
   */
  url: string;
}>;

/**
 * Check of readiness of the server of the dev stand: requests to URL are repeated until it is ready.
 * Network errors and `false` from `isReady` repeat the request; a string from `isReady` is a reason
 * why the server is not ready (without repeats). By default, a response with status below 500 is ready,
 * and a status 500 or above is a reason.
 */
export type DevStandReadinessCheck = Readonly<{
  intervalInMs?: number;
  isReady?: (response: Response) => Promise<boolean | string> | boolean | string;
  timeoutInMs: number;
  url: string;
}>;

/**
 * Repair of the dev stand after a failed attempt to start the server.
 */
export type DevStandRepair = (
  options: Readonly<{reason: string; runToLog: DevStandRunToLog}>,
) => Promise<boolean>;

/**
 * Runs command with output to the log of the dev stand; resolves with `true` if the command succeeded.
 */
export type DevStandRunToLog = (
  command: string,
  args: readonly string[],
  options?: Readonly<{shell?: boolean}>,
) => Promise<boolean>;

/**
 * State of running dev stand.
 * @internal
 */
export type DevStandState = {
  readonly aiRunId: string;
  exitCode: number | undefined;
  readonly finish: (exitCode: number) => void;
  readonly logPath: string;
  readonly options: DevStandOptions;
  readonly projectDirectory: string;
  readonly relativeLogPath: string;
  repairCommand: Promise<boolean> | undefined;
  readonly runDirectory: string;
  server: DevStandServer | undefined;
  stopReason: string | undefined;
};

/**
 * Server process of the dev stand.
 * @internal
 */
export type DevStandServer = Readonly<{
  child: ChildProcess;
  exitSignal: AbortSignal;
  getExitReason: () => string | undefined;
}>;
