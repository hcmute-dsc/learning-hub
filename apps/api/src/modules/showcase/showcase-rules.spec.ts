import { publishShowcaseSchema, isSafeHttpsUrl } from '@hub/shared';
import {
  approvedRepoUrl,
  assertCanPublish,
  canRemoveEntry,
  toShowcaseEntry,
  type ShowcaseRow,
} from './showcase-rules';

describe('isSafeHttpsUrl', () => {
  it('accepts full https links', () => {
    expect(isSafeHttpsUrl('https://github.com/alice/final/pull/3')).toBe(true);
    expect(isSafeHttpsUrl('https://alice.github.io/demo?x=1#top')).toBe(true);
  });

  it('refuses other schemes, credentials and bare hosts', () => {
    for (const bad of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,hi',
      'http://example.com',
      'https://user:pass@example.com',
      'https://localhost/x',
      'github.com/alice',
      '',
    ]) {
      expect(isSafeHttpsUrl(bad)).toBe(false);
    }
  });

  it('refuses forms the URL parser fixes up but the database CHECK would reject', () => {
    for (const odd of ['HTTPS://example.com', 'https:example.com', 'https:\\\\example.com']) {
      expect(isSafeHttpsUrl(odd)).toBe(false);
    }
  });

  it('refuses links longer than 500 characters', () => {
    expect(isSafeHttpsUrl(`https://example.com/${'a'.repeat(500)}`)).toBe(false);
  });
});

describe('publishShowcaseSchema', () => {
  it('trims the description and turns an empty demo link into null', () => {
    expect(publishShowcaseSchema.parse({ description: '  Web bán sách  ', demoUrl: '' })).toEqual({
      description: 'Web bán sách',
      demoUrl: null,
    });
    expect(publishShowcaseSchema.parse({ description: 'x' })).toEqual({
      description: 'x',
      demoUrl: null,
    });
  });

  it('refuses an empty or too long description, and an unsafe demo link', () => {
    expect(publishShowcaseSchema.safeParse({ description: '   ' }).success).toBe(false);
    expect(publishShowcaseSchema.safeParse({ description: 'a'.repeat(501) }).success).toBe(false);
    expect(
      publishShowcaseSchema.safeParse({ description: 'x', demoUrl: 'javascript:alert(1)' }).success,
    ).toBe(false);
  });

  it('refuses unknown fields, so the repo link cannot be sent by the member', () => {
    expect(
      publishShowcaseSchema.safeParse({ description: 'x', repoUrl: 'https://evil.example/x' })
        .success,
    ).toBe(false);
  });
});

describe('approvedRepoUrl', () => {
  it('takes the newest approved submission with a safe link', () => {
    expect(
      approvedRepoUrl([
        { status: 'changes_requested', sourceUrl: 'https://github.com/a/r/pull/3' },
        { status: 'approved', sourceUrl: 'https://github.com/a/r/pull/2' },
        { status: 'approved', sourceUrl: 'https://github.com/a/r/pull/1' },
      ]),
    ).toBe('https://github.com/a/r/pull/2');
  });

  it('skips approved submissions without a safe link', () => {
    expect(
      approvedRepoUrl([
        { status: 'approved', sourceUrl: null },
        { status: 'approved', sourceUrl: 'http://old.example/x' },
        { status: 'approved', sourceUrl: 'https://github.com/a/r' },
      ]),
    ).toBe('https://github.com/a/r');
  });

  it('is null until a submission is approved', () => {
    expect(approvedRepoUrl([])).toBeNull();
    expect(approvedRepoUrl([{ status: 'awaiting_review', sourceUrl: 'https://x.dev/a' }])).toBe(
      null,
    );
  });
});

describe('assertCanPublish', () => {
  it('needs an approved capstone (409)', () => {
    expect(() => assertCanPublish(null)).toThrow(expect.objectContaining({ status: 409 }));
    expect(assertCanPublish('https://github.com/a/r')).toBe('https://github.com/a/r');
  });
});

describe('canRemoveEntry', () => {
  it('lets the owner and admins take an entry down, nobody else', () => {
    expect(canRemoveEntry({ id: 'u1', roles: ['member'] }, 'u1')).toBe(true);
    expect(canRemoveEntry({ id: 'u2', roles: ['member', 'admin'] }, 'u1')).toBe(true);
    expect(canRemoveEntry({ id: 'u3', roles: ['member', 'mentor'] }, 'u1')).toBe(false);
  });
});

describe('toShowcaseEntry', () => {
  const row: ShowcaseRow = {
    id: 'e1',
    userId: 'u1',
    description: 'Web bán sách',
    repoUrl: 'https://github.com/alice/shop',
    demoUrl: null,
    publishedAt: new Date('2026-12-01T03:00:00Z'),
    user: { id: 'u1', githubLogin: 'alice', displayName: 'Alice', avatarUrl: null },
    track: { slug: 'web', title: 'Web' },
    exercise: { id: 'x1', title: 'Dự án cuối khóa' },
  };

  it('maps the row and says whether the viewer may take it down', () => {
    expect(toShowcaseEntry(row, { id: 'u1', roles: ['member'] })).toEqual({
      id: 'e1',
      member: row.user,
      track: row.track,
      exercise: row.exercise,
      description: 'Web bán sách',
      repoUrl: 'https://github.com/alice/shop',
      demoUrl: null,
      publishedAt: '2026-12-01T03:00:00.000Z',
      canRemove: true,
    });
    expect(toShowcaseEntry(row, { id: 'u2', roles: ['member'] }).canRemove).toBe(false);
  });
});
