import {existsSync, readdirSync} from 'node:fs';

import {getAiAdditionsDirectory} from './getAiAdditionsDirectory';
import {getAiDocumentNames} from './getAiDocumentNames';

const localSuffix = '.local.md';
const markdownExtension = '.md';

/**
 * Get warnings about files of additions to AI pipeline documents, for which there is no base document
 * (for example, after renaming of the document), so they are never used.
 * @internal
 */
export const getUnusedAdditionsWarnings = (projectDirectory: string): readonly string[] => {
  const additionsDirectory = getAiAdditionsDirectory(projectDirectory);

  if (!existsSync(additionsDirectory)) {
    return [];
  }

  const names = getAiDocumentNames();

  return readdirSync(additionsDirectory)
    .filter((fileName) => fileName.endsWith(markdownExtension))
    .filter((fileName) => {
      const suffix = fileName.endsWith(localSuffix) ? localSuffix : markdownExtension;

      return !names.includes(fileName.slice(0, -suffix.length));
    })
    .map(
      (fileName) =>
        `Warning: file "autotests/ai/${fileName}" is not used, because there is no AI pipeline document with this name (available documents: ${names.join(', ')}); rename or remove it`,
    );
};
