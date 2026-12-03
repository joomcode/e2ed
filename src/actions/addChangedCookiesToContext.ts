import {LogEventType} from '../constants/internal';
import {step} from '../step';
import {getPlaywrightPage} from '../useContext';
import {parseCookieHeader} from '../utils/cookie';

import type {BrowserContext} from '@playwright/test';

import type {Url} from '../types/internal';

type Options = Readonly<{
  /**
   * Cookie header of the request with cookies to add.
   */
  cookieHeader: string | undefined;
  /**
   * Original cookie header of the request (its cookies are already in the context).
   */
  originalCookieHeader: string | undefined;
  skipLogs?: boolean;
  /**
   * Url of the request.
   */
  url: Url;
}>;

type PlaywrightCookie = Parameters<BrowserContext['addCookies']>[0][number];

/**
 * Browsers do not store a cookie, which name and value together are longer.
 */
const maxCookieSizeInBytes = 4096;

/**
 * Adds to the browser context changed cookies, that is cookies from the request cookie header
 * that are absent in the original cookie header of the request or have another value there
 * (cookies, absent in the cookie header, stay in the context).
 * Browser ignores an overridden `cookie` header, and `route.fetch` drops it on redirects,
 * taking cookies from the context instead, so overridden cookies reach the server only from the context.
 * A cookie existing in the context keeps its domain, path and other parameters,
 * a new cookie is added for the host of the url with path `/`.
 * A cookie over the browser size limit cannot be stored, so it is not added: it reaches the server
 * only with the request itself (and is lost on its redirects).
 */
export const addChangedCookiesToContext = async ({
  cookieHeader,
  originalCookieHeader,
  skipLogs = false,
  url,
}: Options): Promise<void> => {
  const originalCookies = parseCookieHeader(originalCookieHeader);
  const changedCookies = parseCookieHeader(cookieHeader).filter(
    ({name, value}) =>
      Buffer.byteLength(name + value) <= maxCookieSizeInBytes &&
      !originalCookies.some((cookie) => cookie.name === name && cookie.value === value),
  );

  if (changedCookies.length === 0) {
    return;
  }

  await step(
    'Add changed cookies to the browser context',
    async () => {
      const context = getPlaywrightPage().context();
      const existingCookies = await context.cookies(url);
      const rootUrl = new URL('/', url).href;

      const cookies = changedCookies.map(({name, value}): PlaywrightCookie => {
        const existingCookie = existingCookies.find((cookie) => cookie.name === name);

        return existingCookie ? {...existingCookie, value} : {name, url: rootUrl, value};
      });

      await context.addCookies(cookies);
    },
    {payload: {changedCookies, url}, skipLogs, type: LogEventType.InternalAction},
  );
};
