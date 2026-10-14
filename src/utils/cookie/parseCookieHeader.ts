import type {Cookie} from '../../types/internal';

/**
 * Parse value of cookie (request) header string into cookies parameters objects
 * (the inverse of `getCookieHeaderString`). Cookie header contains only names and values of cookies,
 * so the returned cookies have no other parameters. Values are returned as is, without decoding.
 * A part without `=` is a cookie with empty name (as browsers send it).
 * @example
 * parseCookieHeader('maps_los=1; _ge=GA1.2.1967685687');
 * // [{name: 'maps_los', value: '1'}, {name: '_ge', value: 'GA1.2.1967685687'}]
 */
export const parseCookieHeader = (cookieHeaderString: string | undefined): readonly Cookie[] => {
  const cookies: Cookie[] = [];

  for (const part of (cookieHeaderString ?? '').split(';')) {
    const trimmedPart = part.trim();

    if (trimmedPart === '') {
      continue;
    }

    const equalIndex = trimmedPart.indexOf('=');

    if (equalIndex === -1) {
      cookies.push({name: '', value: trimmedPart});
    } else {
      cookies.push({
        name: trimmedPart.slice(0, equalIndex).trim(),
        value: trimmedPart.slice(equalIndex + 1).trim(),
      });
    }
  }

  return cookies;
};
