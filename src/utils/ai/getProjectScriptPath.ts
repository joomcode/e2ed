import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

import {AUTOTESTS_DIRECTORY_NAME} from './constants';

const scriptExtension = '.mjs';

/**
 * Get path of the project script `autotests/scripts/<name>.mjs` by its name;
 * throws an error with the list of the project scripts, if there is no such script.
 * @internal
 */
export const getProjectScriptPath = (projectDirectory: string, name: string): string => {
  const scriptsDirectory = join(projectDirectory, AUTOTESTS_DIRECTORY_NAME, 'scripts');
  const names = (existsSync(scriptsDirectory) ? readdirSync(scriptsDirectory) : [])
    .filter((fileName) => fileName.endsWith(scriptExtension))
    .map((fileName) => fileName.slice(0, -scriptExtension.length));

  if (!names.includes(name)) {
    throw new Error(
      `There is no project script ${JSON.stringify(name)}; scripts in "${scriptsDirectory}": ${names.sort().join(', ')}`,
    );
  }

  return join(scriptsDirectory, `${name}${scriptExtension}`);
};
