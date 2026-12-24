import {spawnSync} from 'node:child_process';
import {mkdtempSync, readdirSync, readFileSync, rmSync} from 'node:fs';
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

const claudeConfigDirectoryVariableName = 'CLAUDE_CONFIG_DIR';

const commandRegExp =
  /^cd "<directory of the [a-z ]+>" && (node -e "require\('e2ed\/bin\/ai'\)" -- doc [\da-z-]+)$/m;

test('e2ed-install-ai installs pointers of AI pipeline', {meta: {testId: '52'}}, async () => {
  const configDirectory = mkdtempSync(join(tmpdir(), 'e2ed-install-ai-'));
  const projectDirectory = createAiProject();
  const specDirectory = join(projectDirectory, 'autotests/specs/feature');
  const install = (...args: readonly string[]): ReturnType<typeof runNode> =>
    runNode(projectDirectory, [join(e2edDirectory, 'bin', 'installAi.js'), ...args], {
      env: {[claudeConfigDirectoryVariableName]: configDirectory},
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
        readdirSync(configDirectory),
      ],
      'e2ed-install-ai prints help and rejects unknown arguments without installation',
    ).eql([0, true, 1, true, []]);

    const firstInstall = install();

    await expect(
      firstInstall.exitCode === 0 &&
        firstInstall.stdout.includes('There was no previous installation.'),
      'e2ed-install-ai installs pointers to CLAUDE_CONFIG_DIR',
    ).ok();

    for (const [file, documentName] of Object.entries(pointers)) {
      const text = readFileSync(join(configDirectory, file), 'utf8');

      await expect(text, `pointer ${file} is copied from e2ed`).eql(
        readFileSync(join(e2edDirectory, 'ai', 'install', file), 'utf8'),
      );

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
      readFileSync(join(configDirectory, 'skills/e2ed-ai/install.json'), 'utf8'),
    ) as Readonly<{files: readonly string[]; projectDirectory: string}>;

    await expect(
      [installInfo.projectDirectory, installInfo.files.length],
      'e2ed-install-ai writes information about installation',
    ).eql([projectDirectory, Object.keys(pointers).length]);

    const secondInstall = install();

    await expect(
      secondInstall.exitCode === 0 &&
        secondInstall.stdout.includes('Previous installation (overwritten)') &&
        secondInstall.stdout.includes(projectDirectory),
      'repeated e2ed-install-ai overwrites installation and prints previous one',
    ).ok();
  } finally {
    rmSync(configDirectory, {force: true, recursive: true});
    rmSync(projectDirectory, {force: true, recursive: true});
  }
});
