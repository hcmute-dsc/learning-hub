import { hasNews, type ClubDigest } from '@hub/shared';
import type { ClubWeekFacts } from '../../leaderboard/club-week.reader';
import {
  buildDigestPost,
  DIGEST_MAX_FINISHERS,
  digestFromFacts,
  groupFinishers,
  mostActiveTrack,
  praisedWork,
  reviewSummary,
  rubricPercent,
  topTrackLine,
} from './club-digest';

const at = (day: number) => new Date(Date.UTC(2026, 10, 16 + day, 3));
const item = (userId: string, title: string, day: number, displayName = `Bạn ${userId}`) => ({
  userId,
  displayName,
  title,
  finishedAt: at(day),
});

const EMPTY: ClubDigest = {
  finishers: [],
  praised: [],
  topTrack: null,
  reviews: { count: 0, topMentor: null },
};

/** An approved review with `earned` of 10 rubric points. */
const approved = (userId: string, earned: number, day: number, exercise = `Bài ${userId}`) => ({
  userId,
  displayName: `Bạn ${userId}`,
  exercise,
  mentor: 'Chi',
  reviewedAt: at(day),
  rubricScores: [
    { criterion: 'Đúng', weight: 6, score: Math.min(earned, 6) },
    { criterion: 'Gọn', weight: 4, score: Math.max(earned - 6, 0) },
  ],
});

function post(digest: ClubDigest, over: { note?: string; hiddenUserIds?: string[] } = {}) {
  return buildDigestPost({
    weekId: '2026-W47',
    digest,
    note: over.note ?? '',
    hiddenUserIds: over.hiddenUserIds ?? [],
    hubUrl: 'https://hub.example',
  });
}

describe('groupFinishers', () => {
  it('puts chapters and tracks of one member together, in order of the first finish', () => {
    const finishers = groupFinishers({
      chapters: [item('b', 'Git cơ bản', 1), item('a', 'Nhánh', 2), item('b', 'Nhánh', 3)],
      tracks: [item('a', 'Git & GitHub', 0)],
    });
    expect(finishers).toEqual([
      { user: { id: 'a', displayName: 'Bạn a' }, chapters: ['Nhánh'], tracks: ['Git & GitHub'] },
      { user: { id: 'b', displayName: 'Bạn b' }, chapters: ['Git cơ bản', 'Nhánh'], tracks: [] },
    ]);
  });
});

describe('mostActiveTrack', () => {
  it('picks the most completions, then more members, then the title', () => {
    const top = mostActiveTrack([
      { slug: 'sql', title: 'SQL', completions: 5, members: 2 },
      { slug: 'git', title: 'Git', completions: 5, members: 3 },
      { slug: 'py', title: 'Python', completions: 1, members: 1 },
    ]);
    expect(top?.slug).toBe('git');
    expect(
      mostActiveTrack([
        { slug: 'b', title: 'B', completions: 2, members: 1 },
        { slug: 'a', title: 'A', completions: 2, members: 1 },
      ])?.slug,
    ).toBe('a');
  });

  it('is null for a quiet week', () => {
    expect(mostActiveTrack([])).toBeNull();
  });
});

describe('rubricPercent', () => {
  it('adds the rubric lines up like the review page', () => {
    expect(rubricPercent([{ criterion: 'a', weight: 3, score: 2 }])).toBe(67);
    expect(rubricPercent(approved('a', 10, 0).rubricScores)).toBe(100);
  });

  it('is null for missing or broken scores', () => {
    expect(rubricPercent(null)).toBeNull();
    expect(rubricPercent([])).toBeNull();
    expect(rubricPercent([{ criterion: 'a', weight: '3', score: 2 }])).toBeNull();
    expect(rubricPercent({ weight: 3, score: 3 })).toBeNull();
  });
});

describe('praisedWork', () => {
  it('keeps reviews from 90% up, best score first, then the earliest', () => {
    const praised = praisedWork([
      approved('a', 9, 1),
      approved('b', 8, 0),
      approved('c', 10, 2),
      approved('d', 9, 0),
    ]);
    expect(praised.map((p) => p.user.id)).toEqual(['c', 'd']);
    expect(praised[0]).toEqual({
      user: { id: 'c', displayName: 'Bạn c' },
      exercise: 'Bài c',
      mentor: 'Chi',
    });
  });

  it('names a member once, at most two works, and nobody in a week without praise', () => {
    const praised = praisedWork([
      approved('a', 10, 0, 'Một'),
      approved('a', 10, 1, 'Hai'),
      approved('b', 9, 2),
      approved('c', 9, 3),
    ]);
    expect(praised.map((p) => [p.user.id, p.exercise])).toEqual([
      ['a', 'Một'],
      ['b', 'Bài b'],
    ]);
    expect(praisedWork([approved('a', 8, 0)])).toEqual([]);
    expect(praisedWork([{ ...approved('a', 10, 0), rubricScores: null }])).toEqual([]);
  });
});

describe('topTrackLine', () => {
  const track = { slug: 'git', title: 'Git', completions: 5, members: 3 };

  it('gives the member count from 3 members up', () => {
    expect(topTrackLine(track)).toContain('5 bài hoàn thành bởi 3 thành viên');
  });

  it('leaves the member count out below 3, so a small track does not tell who it was', () => {
    for (const members of [1, 2]) {
      const line = topTrackLine({ ...track, members });
      expect(line).toContain('5 bài hoàn thành');
      expect(line).not.toContain('thành viên');
    }
    expect(topTrackLine(null)).toBe('');
  });
});

describe('reviewSummary', () => {
  it('adds up reviews and names the busiest mentor', () => {
    expect(
      reviewSummary([
        { displayName: 'Mentor B', count: 2 },
        { displayName: 'Mentor A', count: 4 },
      ]),
    ).toEqual({ count: 6, topMentor: { displayName: 'Mentor A', count: 4 } });
  });

  it('has no mentor when nobody reviewed', () => {
    expect(reviewSummary([])).toEqual({ count: 0, topMentor: null });
  });
});

describe('hasNews', () => {
  it('is false for an empty week, and when every finisher is hidden', () => {
    expect(hasNews(EMPTY)).toBe(false);
    const digest = {
      ...EMPTY,
      finishers: groupFinishers({ chapters: [item('a', 'X', 0)], tracks: [] }),
    };
    expect(hasNews(digest)).toBe(true);
    expect(hasNews(digest, ['a'])).toBe(false);
  });

  it('counts praised works of members who are not hidden', () => {
    const digest = { ...EMPTY, praised: praisedWork([approved('a', 10, 0)]) };
    expect(hasNews(digest)).toBe(true);
    expect(hasNews(digest, ['a'])).toBe(false);
  });
});

describe('buildDigestPost', () => {
  const facts: ClubWeekFacts = {
    chapters: [item('a', 'Nhánh', 1, 'An')],
    tracks: [item('b', 'Git & GitHub', 2, 'Bình')],
    trackActivity: [{ slug: 'git', title: 'Git & GitHub', completions: 12, members: 4 }],
    reviewers: [{ displayName: 'Chi', count: 3 }],
    approvedReviews: [{ ...approved('a', 10, 1, 'Mở PR đầu tiên'), displayName: 'An' }],
  };

  it('is null when there is nothing to say', () => {
    expect(post(EMPTY)).toBeNull();
  });

  it('lists finishers, the top track and reviews, and pings nobody', () => {
    const result = post(digestFromFacts(facts), { note: 'Chào cả nhà' })!;
    const text = result.embeds[0] as { description: string; title: string };
    expect(text.title).toBe('📰 Bản tin tuần 2026-W47');
    expect(text.description).toContain('Chào cả nhà');
    expect(text.description).toContain('**An** xong chặng “Nhánh”');
    expect(text.description).toContain('**Bình** về đích track “Git & GitHub”');
    expect(text.description).toContain('12 bài hoàn thành bởi 4 thành viên');
    expect(text.description).toContain('3 bài đã được review. Cảm ơn mentor **Chi** (3 bài)!');
    expect(text.description).toContain(
      '**🌟 Được mentor khen**\n• **An** — bài “Mở PR đầu tiên” (mentor Chi)',
    );
    expect(result.mentionUserIds).toEqual([]);
    expect(result.content).not.toContain('@');
  });

  it('leaves hidden members out', () => {
    const result = post(digestFromFacts(facts), { hiddenUserIds: ['a'] })!;
    const { description } = result.embeds[0] as { description: string };
    expect(description).not.toContain('An');
    expect(description).not.toContain('Được mentor khen');
    expect(description).toContain('Bình');
  });

  it('escapes names, titles and the note, so nobody can ping or format', () => {
    const digest = digestFromFacts({
      ...facts,
      chapters: [item('a', '**[x](http://evil)**', 1, '@everyone')],
      approvedReviews: [
        {
          ...approved('b', 10, 1, '[bấm](http://evil)'),
          displayName: '@here',
          mentor: '@everyone',
        },
      ],
    });
    const { description } = post(digest, { note: '<@123456789012345678> hi' })!.embeds[0] as {
      description: string;
    };
    expect(description).not.toContain('@everyone');
    expect(description).not.toContain('@here');
    expect(description).not.toContain('<@123456789012345678>');
    expect(description).not.toContain('](http');
  });

  it('caps the names and counts the rest', () => {
    const chapters = Array.from({ length: DIGEST_MAX_FINISHERS + 3 }, (_, i) =>
      item(`u${i}`, 'Nhánh', 0),
    );
    const { description } = post(digestFromFacts({ ...facts, chapters, tracks: [] }))!
      .embeds[0] as { description: string };
    expect(description).toContain('… và 3 bạn khác');
  });

  it("stays within Discord's 4096-character description with long names and titles", () => {
    const long = 'Đ'.repeat(200);
    const chapters = Array.from({ length: DIGEST_MAX_FINISHERS }, (_, i) =>
      ['x', 'y', 'z', 'w'].map((c) => item(`u${i}`, `${c}${long}`, 0, `${long}${i}`)),
    ).flat();
    const { description } = post(digestFromFacts({ ...facts, chapters, tracks: [] }), {
      note: '*'.repeat(500),
    })!.embeds[0] as { description: string };
    expect(description.length).toBeLessThanOrEqual(4096);
    expect(description).toMatch(/… và \d+ bạn khác/);
    expect(description).toContain('Cảm ơn mentor');
  });
});
