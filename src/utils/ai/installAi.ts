import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';

import {getClaudeConfigDirectory} from './getClaudeConfigDirectory';
import {getE2edDirectory} from './getE2edDirectory';
import {getFilesToInstall} from './getFilesToInstall';
import {readPackageVersion} from './readPackageVersion';

type InstallInfo = Readonly<Record<string, unknown>>;

const howToRunText =
  'Run the pipeline by "/e2ed-ai <path to .feature file>" in Claude Code or by "$e2ed-ai <path to .feature file>" in Codex.';

const helpText = `e2ed-install-ai: installs AI pipeline of e2ed (skills and agents) for Claude Code and for Codex.
Run it from the directory of the project with e2ed (or any directory inside it):
  npx e2ed-install-ai
It puts pointers (skills "e2ed-ai", "e2ed-locators", agents "e2ed-ai-implementer", "e2ed-ai-reviewer")
to the directories of both, overwriting the previous installation (it does not check which of them you use):
  Claude Code: skills and agents to its configuration directory ("CLAUDE_CONFIG_DIR" or "~/.claude");
  Codex: skills to "~/.agents/skills", agents to "agents" of its configuration directory ("CODEX_HOME" or "~/.codex").
${howToRunText}
Options:
  --help, -h  print this help (nothing is installed)
`;

/**
 * Reads information about previous installation (if any).
 */
const readInstallInfo = (path: string): InstallInfo | undefined => {
  if (!existsSync(path)) {
    return undefined;
  }

  try {
    return JSON.parse(readFileSync(path, 'utf8')) as InstallInfo;
  } catch {
    return {error: `Cannot parse "${path}"`};
  }
};

/**
 * Installs pointers of AI pipeline (skills and agents) for Claude Code and for Codex (always for both),
 * overwriting previous installation; returns exit code.
 * With `--help` (or `-h`) prints help, and with unknown arguments prints error, without installation.
 * Pointers are stable between versions of e2ed: they run `e2ed-ai doc` from e2ed of the project.
 * @internal
 */
export const installAi = (args: readonly string[]): number => {
  if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write(helpText);

    return 0;
  }

  if (args.length > 0) {
    process.stderr.write(
      `e2ed-install-ai: unknown arguments ${JSON.stringify(args)}, nothing is installed (see "e2ed-install-ai --help")\n`,
    );

    return 1;
  }

  try {
    const installInfoPath = join(getClaudeConfigDirectory(), 'skills', 'e2ed-ai', 'install.json');
    const previousInstallInfo = readInstallInfo(installInfoPath);
    const {claude, codex} = getFilesToInstall();
    const files = [...claude, ...codex];

    for (const {path, text} of files) {
      mkdirSync(dirname(path), {recursive: true});
      writeFileSync(path, text);
    }

    const installInfo = {
      e2edDirectory: getE2edDirectory(),
      e2edVersion: readPackageVersion(getE2edDirectory()),
      files: files.map(({path}) => path),
      installedAt: new Date().toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
      projectDirectory: process.cwd(),
    };

    writeFileSync(installInfoPath, `${JSON.stringify(installInfo, null, 2)}\n`);

    const lines = [
      `AI pipeline of e2ed ${installInfo.e2edVersion} is installed.`,
      'For Claude Code:',
      ...claude.map(({path}) => `- ${path}`),
      'For Codex:',
      ...codex.map(({path}) => `- ${path}`),
      previousInstallInfo === undefined
        ? 'There was no previous installation.'
        : `Previous installation (overwritten): ${JSON.stringify(previousInstallInfo)}`,
      howToRunText,
      '',
    ];

    process.stdout.write(lines.join('\n'));

    return 0;
  } catch (error) {
    process.stderr.write(
      `e2ed-install-ai: ${error instanceof Error ? error.message : String(error)}\n`,
    );

    return 1;
  }
};
