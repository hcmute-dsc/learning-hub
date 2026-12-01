/**
 * Where to send a member after GitHub sign-in (learning-hub#165): the page they were on,
 * e.g. `/tracks/sql-30-days` after "Đăng nhập để học". The value comes from the query
 * string, so only a path on this site is accepted (no open redirect, SECURITY §1):
 * it starts with one `/`, has no backslash or control character, and is not an API or
 * sign-in route. Anything else gives null, and the caller falls back to /dashboard.
 */
const MAX_LENGTH = 512;
const BLOCKED = /^\/(api|login|logout|pending)(\/|\?|#|$)/;
/** `\` is read as `/` by browsers (`/\evil.com`); control characters can hide one. */
const UNSAFE_CHAR = /[\\\x00-\x1f\x7f]/;
const BASE = 'http://hub.invalid';

export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_LENGTH) return null;
  if (!value.startsWith('/') || value.startsWith('//') || UNSAFE_CHAR.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const path = `${url.pathname}${url.search}${url.hash}`;
  return BLOCKED.test(path) ? null : path;
}
