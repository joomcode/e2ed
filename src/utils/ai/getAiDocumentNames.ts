import {readdirSync} from 'node:fs';

import {PLAYWRIGHT_CLI_DOCUMENT_NAME} from './constants';
import {getAiDocumentsDirectory} from './getAiDocumentsDirectory';

const markdownExtension = '.md';

/**
 * Get sorted names of all base documents of AI pipeline.
 * @internal
 */
export const getAiDocumentNames = (): readonly string[] => {
  const names = readdirSync(getAiDocumentsDirectory())
    .filter((fileName) => fileName.endsWith(markdownExtension))
    .map((fileName) => fileName.slice(0, -markdownExtension.length));

  return [...names, PLAYWRIGHT_CLI_DOCUMENT_NAME].sort();
};
