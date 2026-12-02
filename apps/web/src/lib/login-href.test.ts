import { describe, expect, it } from 'vitest';
import { githubLoginHref, loginHref, rateLimitedHref, returnPathOrNull } from './login-href';

describe('loginHref', () => {
  it('comes back to the track page', () => {
    expect(loginHref('/tracks/sql-30-days')).toBe('/login?next=%2Ftracks%2Fsql-30-days');
  });

  it('keeps the query, such as a cohort invitation', () => {
    expect(loginHref('/tracks/sql?cohort=k25')).toBe('/login?next=%2Ftracks%2Fsql%3Fcohort%3Dk25');
  });

  it.each([
    undefined,
    null,
    '',
    '/',
    '//evil.example',
    '/\\evil.example',
    'https://evil.example',
    '/login',
    '/login?next=/x',
    '/pending',
    '/logout',
    '/rate-limited',
  ])('gives a plain /login for %j', (next) => {
    expect(loginHref(next)).toBe('/login');
  });
});

describe('rateLimitedHref', () => {
  it('keeps the original path so "Thử lại" returns to the page that hit 429', () => {
    expect(rateLimitedHref('/tracks/sql-30-days')).toBe(
      '/rate-limited?next=%2Ftracks%2Fsql-30-days',
    );
    expect(rateLimitedHref('/rate-limited')).toBe('/rate-limited');
    expect(rateLimitedHref(null)).toBe('/rate-limited');
  });
});

describe('githubLoginHref', () => {
  it('passes next on to the API', () => {
    expect(githubLoginHref('/lessons/abc')).toBe('/api/v1/auth/github/login?next=%2Flessons%2Fabc');
  });

  it('starts a plain sign-in without a useful next', () => {
    expect(githubLoginHref(undefined)).toBe('/api/v1/auth/github/login');
    expect(returnPathOrNull('//x')).toBeNull();
  });
});
