import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

import {E2edError} from '../error';

import {expandIncludes} from './expandIncludes';
import {getAiAdditionsDirectory} from './getAiAdditionsDirectory';
import {getBaseAiDocument} from './getBaseAiDocument';
import {getProjectDirectory} from './getProjectDirectory';
import {getProjectRelativePath} from './getProjectRelativePath';
import {getUnusedAdditionsWarnings} from './getUnusedAdditionsWarnings';

type Layer = Readonly<{text: string; title: string}>;

/**
 * Subcommand `e2ed-ai doc <name>`: prints AI pipeline document with all its layers
 * (base, project and local), expanding include directives.
 * @internal
 */
export const doc = (args: readonly string[]): number => {
  const [name, ...restArgs] = args;

  if (name === undefined || restArgs.length > 0) {
    throw new E2edError('Usage: e2ed-ai doc <name> (see "e2ed-ai help doc")');
  }

  const projectDirectory = getProjectDirectory(process.cwd());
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

  process.stdout.write(lines.join('\n'));

  for (const warning of getUnusedAdditionsWarnings(projectDirectory)) {
    process.stderr.write(`${warning}\n`);
  }

  return 0;
};
