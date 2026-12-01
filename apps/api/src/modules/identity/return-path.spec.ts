import { safeReturnPath } from './return-path';

describe('safeReturnPath', () => {
  it.each([
    ['/tracks/sql-30-days', '/tracks/sql-30-days'],
    ['/lessons/7f1c?tab=notes#q', '/lessons/7f1c?tab=notes#q'],
    ['/', '/'],
    ['/tracks/../dashboard', '/dashboard'],
    // an encoded CR/LF stays encoded and on this site, so it cannot split a header
    ['/%0d%0aSet-Cookie:x', '/%0d%0aSet-Cookie:x'],
  ])('keeps the path on this site: %s', (input, expected) => {
    expect(safeReturnPath(input)).toBe(expected);
  });

  it.each([
    'https://evil.example/',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/\u0000x',
    '/\tx',
    'tracks/sql',
    'javascript:alert(1)',
    '',
    `/${'a'.repeat(600)}`,
    '/api/v1/auth/github/login',
    '/login?next=/x',
    '/logout',
    '/pending',
  ])('refuses %j', (input) => {
    expect(safeReturnPath(input)).toBeNull();
  });

  it('refuses anything that is not a string', () => {
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(['/a', '/b'])).toBeNull();
  });
});
