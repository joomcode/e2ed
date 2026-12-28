import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {MAIN_AI_DOCUMENT_NAME} from './constants';
import {getAiAdditionsDirectory} from './getAiAdditionsDirectory';

type Return = Readonly<{
  /**
   * `true`, if there is nothing in the document except comments (no answers of the developer).
   */
  isEmpty: boolean;
  path: string;
}>;

const commentEnd = '-->';
const commentStart = '<!--';

const localMainDocumentText = `<!--
Local additions of the developer to the main document "${MAIN_AI_DOCUMENT_NAME}" of AI pipeline (playbook).
This file is not committed (see "autotests/.gitignore") and is used only on this computer.
The pipeline writes here the answers of the developer to its questions on the first run in the project
(for example, paths to useful local resources like backend repository).
Write additions as explicit deltas: "instead of X do Y", "additionally do Z".
-->
`;

/**
 * Returns `true`, if there is nothing in the text except comments (`<!-- … -->`) and spaces.
 */
const getIsOnlyComments = (text: string): boolean => {
  const parts = text.split(commentEnd).map((part) => part.trim());
  const textAfterComments = parts.pop();

  return textAfterComments === '' && parts.every((part) => part.startsWith(commentStart));
};

/**
 * Creates local additions to the main AI pipeline document (`autotests/ai/e2ed-ai.local.md`), if there is none.
 * @internal
 */
export const createLocalMainDocument = (projectDirectory: string): Return => {
  const additionsDirectory = getAiAdditionsDirectory(projectDirectory);
  const path = join(additionsDirectory, `${MAIN_AI_DOCUMENT_NAME}.local.md`);

  if (existsSync(path)) {
    return {isEmpty: getIsOnlyComments(readFileSync(path, 'utf8')), path};
  }

  mkdirSync(additionsDirectory, {recursive: true});
  writeFileSync(path, localMainDocumentText);

  return {isEmpty: true, path};
};
