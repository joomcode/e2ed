import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {MAIN_AI_DOCUMENT_NAME} from './constants';
import {getAiAdditionsDirectory} from './getAiAdditionsDirectory';

type Return = Readonly<{isCreated: boolean; path: string}>;

const localMainDocumentText = `<!--
Local additions of the developer to the main document "${MAIN_AI_DOCUMENT_NAME}" of AI pipeline (playbook).
This file is not committed (see "autotests/.gitignore") and is used only on this computer.
The pipeline writes here the answers of the developer to its questions on the first run in the project
(for example, paths to useful local resources like backend repository).
Write additions as explicit deltas: "instead of X do Y", "additionally do Z".
-->
`;

/**
 * Creates local additions to the main AI pipeline document (`autotests/ai/e2ed-ai.local.md`), if there is none.
 * @internal
 */
export const createLocalMainDocument = (projectDirectory: string): Return => {
  const additionsDirectory = getAiAdditionsDirectory(projectDirectory);
  const path = join(additionsDirectory, `${MAIN_AI_DOCUMENT_NAME}.local.md`);

  if (existsSync(path)) {
    return {isCreated: false, path};
  }

  mkdirSync(additionsDirectory, {recursive: true});
  writeFileSync(path, localMainDocumentText);

  return {isCreated: true, path};
};
