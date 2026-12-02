/**
 * Sign-in links that come back to the page the visitor was on (learning-hub#165): the
 * track page's "Đăng nhập để học", and the redirect when a page behind sign-in answers 401.
 * The API checks `next` again (identity/return-path.ts), so this only keeps obviously
 * useless values out of the address bar.
 */

/** Paths that make no sense to come back to after signing in or retrying after 429. */
const NO_RETURN = /^\/(login|logout|pending|rate-limited)(\/|\?|#|$)/;

export function returnPathOrNull(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  if (path === '/' || NO_RETURN.test(path) || path.length > 512) return null;
  return path;
}

/** `/login`, with `?next=` when there is a page to come back to. */
export function loginHref(next?: string | null): string {
  const path = returnPathOrNull(next);
  return path ? `/login?next=${encodeURIComponent(path)}` : '/login';
}

/** `/rate-limited`, with `?next=` so "Thử lại" returns to the page that hit 429 (#193). */
export function rateLimitedHref(next?: string | null): string {
  const path = returnPathOrNull(next);
  return path ? `/rate-limited?next=${encodeURIComponent(path)}` : '/rate-limited';
}

/** The API route that starts GitHub sign-in, passing `next` on. */
export function githubLoginHref(next?: string | null): string {
  const path = returnPathOrNull(next);
  const base = '/api/v1/auth/github/login';
  return path ? `${base}?next=${encodeURIComponent(path)}` : base;
}
