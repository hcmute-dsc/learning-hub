import { describe, expect, it } from 'vitest';
import { type LinkClick, startsPageLoad } from './nav-progress';

const current = new URL('https://learn.example.org/tracks?level=beginner#top');

function click(over: Partial<LinkClick>): LinkClick {
  return {
    href: 'https://learn.example.org/tracks/sql-30-days',
    target: null,
    download: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    ...over,
  };
}

describe('startsPageLoad', () => {
  it('starts for a plain click on another page of the site', () => {
    expect(startsPageLoad(click({}), current)).toBe(true);
  });

  it('starts when only the query changes', () => {
    expect(
      startsPageLoad(
        click({ href: 'https://learn.example.org/tracks?level=intermediate' }),
        current,
      ),
    ).toBe(true);
  });

  it('does not start for the same page or a #hash on it', () => {
    expect(
      startsPageLoad(click({ href: 'https://learn.example.org/tracks?level=beginner' }), current),
    ).toBe(false);
    expect(
      startsPageLoad(
        click({ href: 'https://learn.example.org/tracks?level=beginner#list' }),
        current,
      ),
    ).toBe(false);
  });

  it('does not start for clicks that open a new tab or window', () => {
    expect(startsPageLoad(click({ target: '_blank' }), current)).toBe(false);
    expect(startsPageLoad(click({ ctrlKey: true }), current)).toBe(false);
    expect(startsPageLoad(click({ metaKey: true }), current)).toBe(false);
    expect(startsPageLoad(click({ shiftKey: true }), current)).toBe(false);
    expect(startsPageLoad(click({ button: 1 }), current)).toBe(false);
  });

  it('does not start for other sites, downloads and API routes', () => {
    expect(startsPageLoad(click({ href: 'https://github.com/hcmute-dsc' }), current)).toBe(false);
    expect(startsPageLoad(click({ download: true }), current)).toBe(false);
    expect(
      startsPageLoad(
        click({ href: 'https://learn.example.org/api/v1/tracks/sql-30-days/downloads/setup.zip' }),
        current,
      ),
    ).toBe(false);
  });

  it('does not start when there is no link or another handler took the click', () => {
    expect(startsPageLoad(click({ href: null }), current)).toBe(false);
    expect(startsPageLoad(click({ defaultPrevented: true }), current)).toBe(false);
  });

  it('treats target="_self" like no target', () => {
    expect(startsPageLoad(click({ target: '_self' }), current)).toBe(true);
  });
});
