type Options = Readonly<{description?: string | undefined; url: string}>;

/**
 * Get URL of the dev stand with its description (if any) for the lines of the dev stand.
 * @internal
 */
export const getDevStandAddress = ({description, url}: Options): string =>
  description === undefined ? url : `${url} (${description})`;
