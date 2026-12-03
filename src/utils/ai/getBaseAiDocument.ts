import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {E2edError} from '../error';

import {PLAYWRIGHT_CLI_DOCUMENT_NAME} from './constants';
import {getAiDocumentNames} from './getAiDocumentNames';
import {getAiDocumentsDirectory} from './getAiDocumentsDirectory';
import {getE2edDirectory} from './getE2edDirectory';
import {getPlaywrightCoreDirectory} from './getPlaywrightCoreDirectory';
import {readPackageVersion} from './readPackageVersion';

type Return = Readonly<{path: string; source: string; text: string}>;

const documentNameRegExp = /^[\da-z]+(?:-[\da-z]+)*$/;

/**
 * Get base layer of the AI pipeline document by its name.
 * The base layer of `playwright-cli` document is the skill `playwright-cli` from Playwright.
 * @internal
 */
export const getBaseAiDocument = (name: string): Return => {
  const names = getAiDocumentNames();

  if (!documentNameRegExp.test(name) || !names.includes(name)) {
    throw new E2edError(
      `Unknown AI pipeline document ${JSON.stringify(name)}; available documents: ${names.join(', ')}`,
    );
  }

  if (name !== PLAYWRIGHT_CLI_DOCUMENT_NAME) {
    const path = join(getAiDocumentsDirectory(), `${name}.md`);

    return {
      path,
      source: `e2ed ${readPackageVersion(getE2edDirectory())}`,
      text: readFileSync(path, 'utf8'),
    };
  }

  const playwrightCoreDirectory = getPlaywrightCoreDirectory();
  const skillDirectory = join(playwrightCoreDirectory, 'lib', 'tools', 'skills', name);
  const path = join(skillDirectory, 'SKILL.md');
  const referencesDirectory = join(skillDirectory, 'references');
  const references = readdirSync(referencesDirectory)
    .sort()
    .map((fileName) => `- ${join(referencesDirectory, fileName)}`);

  const text = [
    readFileSync(path, 'utf8').trimEnd(),
    '',
    'Reference files of this skill (read them when needed):',
    ...references,
    '',
    'In e2ed AI pipeline run playwright-cli only through e2ed-ai (in the directory of the pipeline run):',
    '`node -e "require(\'e2ed/bin/ai\')" -- browser <aiRunId> <arguments>` instead of `playwright-cli <arguments>`.',
  ].join('\n');

  return {path, source: `playwright-core ${readPackageVersion(playwrightCoreDirectory)}`, text};
};
