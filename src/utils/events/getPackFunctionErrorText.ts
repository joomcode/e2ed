import {E2edError} from '../error';

type Kind = 'after pack' | 'before pack';

/**
 * Get text of global error by error of `doBeforePack` or `doAfterPack` function:
 * a line with the name of the function, then the message of the error thrown by it.
 * @internal
 */
export const getPackFunctionErrorText = (kind: Kind, error: unknown): string => {
  let cause = error;
  let firstLine = `A "${kind}" function threw an error:`;

  if (error instanceof E2edError) {
    const fn = error.params?.['fn'];

    if (typeof fn === 'function') {
      cause = error.cause;
      firstLine = `The "${kind}" function "${fn.name || 'anonymous'}" threw an error:`;
    }
  }

  const message = cause instanceof Error ? cause.message : String(cause);

  return `${firstLine}\n${message}`;
};
