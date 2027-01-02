import {runGit} from './runGit';

/**
 * Returns `true`, if the commit is `HEAD` or its ancestor (so the changes since this commit can be shown).
 * @internal
 */
export const getIsInHistory = (cwd: string, commit: string): boolean => {
  try {
    runGit(cwd, ['merge-base', '--is-ancestor', commit, 'HEAD']);

    return true;
  } catch {
    return false;
  }
};
