import {getAiDocumentNames} from './getAiDocumentNames';
import {getBaseAiDocument} from './getBaseAiDocument';

const titleRegExp = /^# (.+)$/m;

/**
 * Get list of all base documents of AI pipeline: a line with the name and the title of each document.
 * @internal
 */
export const getAiDocumentsList = (): string =>
  getAiDocumentNames()
    .map((name) => `- ${name}: ${titleRegExp.exec(getBaseAiDocument(name).text)?.[1] ?? ''}`)
    .join('\n');
