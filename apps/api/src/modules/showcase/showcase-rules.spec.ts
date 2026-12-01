import { publishShowcaseSchema, isSafeHttpsUrl, showcaseQuerySchema } from '@hub/shared';
import {
  approvedRepoUrl,
  assertCanPublish,
  canRemoveEntry,
  showcaseEntryWhere,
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
  it('trims the name and description and turns an empty demo link into null', () => {
    expect(
      publishShowcaseSchema.parse({
        title: '  Shop sách  ',
        description: '  Web bán sách  ',
        demoUrl: '',
      }),
    ).toEqual({ title: 'Shop sách', description: 'Web bán sách', demoUrl: null });
    expect(publishShowcaseSchema.parse({ title: 'S', description: 'x' })).toEqual({
      title: 'S',
      description: 'x',
      demoUrl: null,
    });
  });

  it('refuses an empty or too long name or description, and an unsafe demo link', () => {
    const ok = { title: 'Shop', description: 'x' };
    expect(publishShowcaseSchema.safeParse({ ...ok, title: '   ' }).success).toBe(false);
    expect(publishShowcaseSchema.safeParse({ ...ok, title: 'a'.repeat(81) }).success).toBe(false);
    expect(publishShowcaseSchema.safeParse({ description: 'x' }).success).toBe(false);
    expect(publishShowcaseSchema.safeParse({ ...ok, description: '   ' }).success).toBe(false);
    expect(publishShowcaseSchema.safeParse({ ...ok, description: 'a'.repeat(501) }).success).toBe(
      false,
    );
    expect(publishShowcaseSchema.safeParse({ ...ok, demoUrl: 'javascript:alert(1)' }).success).toBe(
      false,
    );
  });

  it('refuses unknown fields, so the repo link cannot be sent by the member', () => {
    expect(
      publishShowcaseSchema.safeParse({
        title: 'Shop',
        description: 'x',
        repoUrl: 'https://evil.example/x',
      }).success,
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
    title: 'Shop sách',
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
      title: 'Shop sách',
      description: 'Web bán sách',
      repoUrl: 'https://github.com/alice/shop',
      demoUrl: null,
      publishedAt: '2026-12-01T03:00:00.000Z',
      canRemove: true,
    });
    expect(toShowcaseEntry(row, { id: 'u2', roles: ['member'] }).canRemove).toBe(false);
  });

  it('shows the exercise title for entries published before projects had a name', () => {
    expect(toShowcaseEntry({ ...row, title: '' }, { id: 'u1', roles: ['member'] }).title).toBe(
      'Dự án cuối khóa',
    );
  });
});

describe('showcaseQuerySchema', () => {
  it('takes a track, a cohort code or "-", a member and a certificate code', () => {
    const query = {
      track: 'web',
      cohort: 'web-2026-hk1',
      member: 'alice',
      certificate: 'abcdefghijklmnopqrstuvwx',
    };
    expect(showcaseQuerySchema.parse(query)).toEqual(query);
    expect(showcaseQuerySchema.parse({ cohort: '-' })).toEqual({ cohort: '-' });
  });

  it('refuses malformed values and unknown keys', () => {
    for (const query of [
      { cohort: 'Web 2026' },
      { cohort: '--' },
      { certificate: 'short' },
      { member: 'a b' },
      { page: '2' },
    ]) {
      expect(showcaseQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});

describe('showcaseEntryWhere', () => {
  const VISIBLE = { user: { status: 'active', deletedAt: null } };

  it('lists active tracks and visible members without filters', () => {
    expect(showcaseEntryWhere({}, ['web', 'sql'])).toEqual({
      AND: [{ track: { status: 'active' } }, VISIBLE],
    });
  });

  it('narrows to a track and a member (login in any case)', () => {
    expect(showcaseEntryWhere({ track: 'web', member: 'Alice' }, ['web'])).toEqual({
      AND: [
        { track: { status: 'active', slug: 'web' } },
        VISIBLE,
        { user: { githubLogin: { equals: 'Alice', mode: 'insensitive' } } },
      ],
    });
  });

  it('keeps a cohort: its track, and owners who joined it', () => {
    expect(showcaseEntryWhere({ cohort: 'web-k1' }, ['web']).AND).toEqual([
      { track: { status: 'active' } },
      VISIBLE,
      { track: { cohorts: { some: { code: 'web-k1' } } } },
      { user: { enrollments: { some: { cohort: 'web-k1' } } } },
    ]);
  });

  it('"-" keeps owners with no cohort in the entry’s own track, track by track', () => {
    const where = showcaseEntryWhere({ cohort: '-' }, ['web', 'sql']);
    expect(where.AND).toContainEqual({
      OR: [
        {
          track: { slug: 'web' },
          user: { enrollments: { some: { cohort: null, track: { slug: 'web' } } } },
        },
        {
          track: { slug: 'sql' },
          user: { enrollments: { some: { cohort: null, track: { slug: 'sql' } } } },
        },
      ],
    });
  });

  it('"-" with a track checks only that track', () => {
    const where = showcaseEntryWhere({ track: 'sql', cohort: '-' }, ['web', 'sql']);
    expect(where.AND).toContainEqual({
      OR: [
        {
          track: { slug: 'sql' },
          user: { enrollments: { some: { cohort: null, track: { slug: 'sql' } } } },
        },
      ],
    });
  });

  it('narrows to the member and track of a certificate', () => {
    const where = showcaseEntryWhere({}, ['web'], { userId: 'u1', trackId: 't1' });
    expect(where.AND).toContainEqual({ userId: 'u1', trackId: 't1' });
  });
});
