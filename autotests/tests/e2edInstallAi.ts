import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readdirSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import {test} from 'autotests';
import {createAiProject, e2edDirectory, runNode} from 'autotests/utils';
import {expect} from 'e2ed';

const pointers = {
  'agents/e2ed-ai-implementer.md': 'implementer',
  'agents/e2ed-ai-reviewer.md': 'reviewer',
  'skills/e2ed-ai/SKILL.md': 'e2ed-ai',
  'skills/e2ed-locators/SKILL.md': 'locators',
} as const;

const codexAgentRegExp =
  /^name = "(?<name>[^"]+)"\ndescription = "(?<description>[^"]+)"\ndeveloper_instructions = '{3}\n(?<instructions>[^]*)'{3}\n$/;

const commandRegExp =
  /^cd "<directory of the [a-z ]+>" && (node -e "require\('e2ed\/bin\/ai'\)" -- doc [\da-z-]+)$/m;

const claudeDirectoryName = 'claude-config';
const codexDirectoryName = 'codex-config';

/**
 * Get environment variables for installation only to subdirectories of the specified home directory
 * (without them, the test would change the real home directory).
 */
const getInstallEnv = (homeDirectory: string): Readonly<Record<string, string>> =>
  Object.fromEntries([
    ['CLAUDE_CONFIG_DIR', join(homeDirectory, claudeDirectoryName)],
    ['CODEX_HOME', join(homeDirectory, codexDirectoryName)],
    ['HOME', homeDirectory],
    ['USERPROFILE', homeDirectory],
  ]);

/**
 * Checks that the pointer for Codex has the same content as the pointer for Claude Code.
 */
const assertCodexPointer = async (
  homeDirectory: string,
  file: string,
  claudeText: string,
): Promise<void> => {
  if (file.startsWith('skills/')) {
    await expect(
      readFileSync(join(homeDirectory, '.agents', file), 'utf8'),
      `skill ${file} for Codex is the same as for Claude Code`,
    ).eql(claudeText);

    return;
  }

  const codexFile = file.replace(/md$/, 'toml');
  const codexText = readFileSync(join(homeDirectory, codexDirectoryName, codexFile), 'utf8');
  const {description, instructions, name} = codexAgentRegExp.exec(codexText)?.groups ?? {};

  await expect(
    `---\nname: ${name}\ndescription: ${description}\n---\n${instructions}`,
    `agent ${codexFile} for Codex has the same name, description and instructions as for Claude Code`,
  ).eql(claudeText);
};

test('e2ed-install-ai installs pointers of AI pipeline', {meta: {testId: '52'}}, async () => {
  const homeDirectory = mkdtempSync(join(tmpdir(), 'e2ed-install-ai-'));
  const claudeDirectory = join(homeDirectory, claudeDirectoryName);
  const projectDirectory = createAiProject();
  const specDirectory = join(projectDirectory, 'autotests/specs/feature');
  const install = (...args: readonly string[]): ReturnType<typeof runNode> =>
    runNode(projectDirectory, [join(e2edDirectory, 'bin', 'installAi.js'), ...args], {
      env: getInstallEnv(homeDirectory),
    });

  try {
    const help = install('--help');
    const unknownArguments = install('--force');

    await expect(
      [
        help.exitCode,
        help.stdout.startsWith('e2ed-install-ai: installs AI pipeline'),
        unknownArguments.exitCode,
        unknownArguments.stderr.includes('nothing is installed'),
        readdirSync(homeDirectory),
      ],
      'e2ed-install-ai prints help and rejects unknown arguments without installation',
    ).eql([0, true, 1, true, []]);

    const firstInstall = install();

    await expect(
      firstInstall.exitCode === 0 &&
        firstInstall.stdout.includes('There was no previous installation.'),
      'e2ed-install-ai installs pointers',
    ).ok();

    for (const [file, documentName] of Object.entries(pointers)) {
      const text = readFileSync(join(claudeDirectory, file), 'utf8');

      await expect(text, `pointer ${file} is copied from e2ed for Claude Code`).eql(
        readFileSync(join(e2edDirectory, 'ai', 'install', file), 'utf8'),
      );

      await assertCodexPointer(homeDirectory, file, text);

      const command = commandRegExp.exec(text)?.[1];

      await expect(command, `pointer ${file} contains command for document "${documentName}"`).eql(
        `node -e "require('e2ed/bin/ai')" -- doc ${documentName}`,
      );

      const {status, stdout} = spawnSync(String(command), {
        cwd: specDirectory,
        encoding: 'utf8',
        shell: true,
      });

      await expect(
        status === 0 && stdout.includes(`# e2ed-ai document "${documentName}"`),
        `command of pointer ${file} prints document "${documentName}"`,
      ).ok();
    }

    const installInfo = JSON.parse(
      readFileSync(join(claudeDirectory, 'skills/e2ed-ai/install.json'), 'utf8'),
    ) as Readonly<{files: readonly string[]; projectDirectory: string}>;

    await expect(
      [
        installInfo.projectDirectory,
        installInfo.files.length,
        installInfo.files.filter((file) => !existsSync(file)),
      ],
      'e2ed-install-ai writes information about installation with paths of all files for both',
    ).eql([projectDirectory, 2 * Object.keys(pointers).length, []]);

    const secondInstall = install();

    await expect(
      secondInstall.exitCode === 0 &&
        secondInstall.stdout.includes('Previous installation (overwritten)') &&
        secondInstall.stdout.includes(projectDirectory),
      'repeated e2ed-install-ai overwrites installation and prints previous one',
    ).ok();
  } finally {
    rmSync(homeDirectory, {force: true, recursive: true});
    rmSync(projectDirectory, {force: true, recursive: true});
  }
});
