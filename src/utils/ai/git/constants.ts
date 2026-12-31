import {AUTOTESTS_DIRECTORY_NAME} from '../constants';

/**
 * Environment variables of git commands: they should not write to the repository (even refresh its index).
 * @internal
 */
export const GIT_ENV: Readonly<Record<string, string>> = {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  GIT_OPTIONAL_LOCKS: '0',
};

/**
 * Files of the project (relative to its directory) without its reports (which are usually ignored by git anyway).
 * @internal
 */
export const PROJECT_PATHSPECS: readonly string[] = [
  '.',
  `:(exclude)${AUTOTESTS_DIRECTORY_NAME}/reports`,
];
