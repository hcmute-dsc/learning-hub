import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { Me, ProblemDetails } from '@hub/shared';
import { loginHref, rateLimitedHref } from './login-href';
import { PAGE_PATH_HEADER } from './page-path';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(readonly problem: ProblemDetails) {
    super(problem.title);
  }
}

/**
 * Headers every server-side API call carries for the member: their cookies, and the
 * client address the reverse proxy put in X-Forwarded-For. The API limits requests per
 * client IP (ThrottlerModule); without this header every page render would come from
 * the web container's address, and all members together would share one limit.
 */
async function memberHeaders(): Promise<Record<string, string>> {
  const forwarded: Record<string, string> = { cookie: (await cookies()).toString() };
  const clientIp = (await headers()).get('x-forwarded-for');
  if (clientIp) forwarded['x-forwarded-for'] = clientIp;
  return forwarded;
}

/**
 * Server-side API call that forwards the user's cookies and IP. Permission decisions
 * stay in the API; this only redirects on 401 / pending accounts.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await request(path, init, 'application/json');
  return (await res.json()) as T;
}

/** `api` for an endpoint that answers plain text (a download file, learning-hub#170). */
export async function apiText(path: string): Promise<string> {
  return (await request(path, {}, 'text/plain')).text();
}

async function request(path: string, init: RequestInit, accept: string): Promise<Response> {
  const res = await fetch(`${API}/api/v1${path}`, {
    ...init,
    headers: { Accept: accept, ...(await memberHeaders()), ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  if (res.ok) return res;

  const problem = (await res.json().catch(() => null)) as ProblemDetails | null;
  // back to this page after GitHub sign-in (learning-hub#165)
  if (res.status === 401) redirect(loginHref((await headers()).get(PAGE_PATH_HEADER)));
  if (res.status === 429) redirect(rateLimitedHref((await headers()).get(PAGE_PATH_HEADER)));
  if (problem?.code === 'ACCOUNT_PENDING') redirect('/pending');
  throw new ApiError(
    problem ?? {
      type: 'about:blank',
      title: res.statusText,
      status: res.status,
      code: 'INTERNAL_ERROR',
    },
  );
}

/**
 * `api` for a page's main resource: 404 (missing or archived) and 422 (malformed id or
 * slug, rejected by the API's ZodPipe) both show the not-found page instead of the
 * error page. Every other error is rethrown.
 */
export async function apiOrNotFound<T>(path: string): Promise<T> {
  return orNotFound(() => api<T>(path));
}

/** `apiText` with the not-found page for 404 and 422, like `apiOrNotFound`. */
export async function apiTextOrNotFound(path: string): Promise<string> {
  return orNotFound(() => apiText(path));
}

async function orNotFound<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (e) {
    if (e instanceof ApiError && (e.problem.status === 404 || e.problem.status === 422)) {
      notFound();
    }
    throw e;
  }
}

/**
 * Current user or null (never redirects). Wrapped in React `cache`, so the layout, the page
 * and helpers such as `canSeeTrackStats` share one /auth/me call per request (the cache
 * lives for one server render, and the cookies are that request's own).
 */
export const getMe = cache(async (): Promise<Me | null> => {
  const member = await memberHeaders();
  if (!member.cookie) return null;
  const res = await fetch(`${API}/api/v1/auth/me`, {
    headers: { Accept: 'application/json', ...member },
    cache: 'no-store',
  }).catch(() => null);
  if (!res?.ok) return null;
  return ((await res.json()) as { data: Me }).data;
});
