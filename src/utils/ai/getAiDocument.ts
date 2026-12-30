import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {expandIncludes} from './expandIncludes';
import {getAiAdditionsDirectory} from './getAiAdditionsDirectory';
import {getBaseAiDocument} from './getBaseAiDocument';
import {getProjectRelativePath} from './getProjectRelativePath';

type Layer = Readonly<{text: string; title: string}>;

/**
 * Get text of AI pipeline document with all its layers (base, project and local), with expanded include directives.
 * @internal
 */
export const getAiDocument = (projectDirectory: string, name: string): string => {
  const baseDocument = getBaseAiDocument(name);
  const layers: Layer[] = [
    {
      text: expandIncludes({filePath: baseDocument.path, text: baseDocument.text}),
      title: `base instructions (${baseDocument.source})`,
    },
  ];

  for (const [fileName, kind] of [
    [`${name}.md`, 'project'],
    [`${name}.local.md`, 'local'],
  ] as const) {
    const filePath = join(getAiAdditionsDirectory(projectDirectory), fileName);

    if (existsSync(filePath)) {
      layers.push({
        text: expandIncludes({filePath, text: readFileSync(filePath, 'utf8')}),
        title: `${kind} additions (${getProjectRelativePath(projectDirectory, filePath)})`,
      });
    }
  }

  const layersWord = layers.length === 1 ? 'layer' : 'layers';
  const lines = [
    `# e2ed-ai document "${name}"`,
    '',
    `This document consists of ${layers.length} ${layersWord}: ${layers.map(({title}) => title).join(', ')}.`,
    layers.length === 1
      ? 'There are no project or local additions.'
      : 'The layers are given in order of increasing priority: each next layer refines and overrides the previous ones, so in case of contradiction follow the later layer.',
  ];

  for (const [index, {text, title}] of layers.entries()) {
    lines.push('', `======== Layer ${index + 1} of ${layers.length}: ${title} ========`, '');
    lines.push(text.trim());
  }

  lines.push('', `======== End of e2ed-ai document "${name}" ========`, '');

  return lines.join('\n');
};
