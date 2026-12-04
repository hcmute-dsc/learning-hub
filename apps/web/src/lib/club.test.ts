import { describe, expect, it } from 'vitest';
import { CLUB_LINKS, isExternalHref } from './club';

describe('CLUB_LINKS.gitGuide (#312)', () => {
  it('points to the hub Git track, not the removed Vietnamese GitHub Docs page', () => {
    expect(CLUB_LINKS.gitGuide).toBe('/tracks/git-github-basics');
    expect(CLUB_LINKS.gitGuide).not.toContain('docs.github.com/vi');
  });
});

describe('isExternalHref', () => {
  it('treats http(s) links as external and hub paths as internal', () => {
    expect(isExternalHref('https://docs.github.com/en/get-started')).toBe(true);
    expect(isExternalHref('HTTP://example.com')).toBe(true);
    expect(isExternalHref('/tracks/git-github-basics')).toBe(false);
    expect(isExternalHref('#contact')).toBe(false);
  });
});
