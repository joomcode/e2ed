import {getAiDocument} from './getAiDocument';
import {getAiDocumentsList} from './getAiDocumentsList';
import {getProjectDirectory} from './getProjectDirectory';
import {getUnusedAdditionsWarnings} from './getUnusedAdditionsWarnings';

/**
 * Subcommand `e2ed-ai doc [name]`: prints AI pipeline document with all its layers
 * (base, project and local), expanding include directives; without name, prints the list of documents.
 * @internal
 */
export const doc = (args: readonly string[]): number => {
  const [name, ...restArgs] = args;

  if (restArgs.length > 0) {
    throw new Error('Usage: e2ed-ai doc [name] (see "e2ed-ai help doc")');
  }

  if (name === undefined) {
    process.stdout.write(
      `Documents (print one by "e2ed-ai doc <name>"):\n${getAiDocumentsList()}\n`,
    );

    return 0;
  }

  const projectDirectory = getProjectDirectory(process.cwd());

  process.stdout.write(getAiDocument(projectDirectory, name));

  for (const warning of getUnusedAdditionsWarnings(projectDirectory)) {
    process.stderr.write(`${warning}\n`);
  }

  return 0;
};
