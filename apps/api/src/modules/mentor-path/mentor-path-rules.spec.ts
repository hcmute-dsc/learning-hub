import {
  ALREADY_DECIDED,
  applyRefusal,
  approveRefusal,
  buildMentorPathView,
  isEligible,
  mentorPathConditions,
  mentorPathState,
} from './mentor-path-rules';

const min = { helpfulAnswers: 3, helpfulPeerReviews: 2 };

describe('mentorPathConditions', () => {
  it('lists the three conditions with progress', () => {
    const conditions = mentorPathConditions(
      { trackCompleted: true, helpfulAnswers: 1, helpfulPeerReviews: 2 },
      min,
    );
    expect(conditions).toEqual([
      { key: 'track_completed', have: 1, need: 1, met: true },
      { key: 'helpful_answers', have: 1, need: 3, met: false },
      { key: 'helpful_peer_reviews', have: 2, need: 2, met: true },
    ]);
    expect(isEligible(conditions)).toBe(false);
  });

  it('is eligible exactly at the minimums', () => {
    const at = mentorPathConditions(
      { trackCompleted: true, helpfulAnswers: 3, helpfulPeerReviews: 2 },
      min,
    );
    expect(isEligible(at)).toBe(true);
  });

  it('needs the track completed, whatever the counts', () => {
    const notDone = mentorPathConditions(
      { trackCompleted: false, helpfulAnswers: 50, helpfulPeerReviews: 50 },
      min,
    );
    expect(isEligible(notDone)).toBe(false);
  });

  it('uses the shared constants by default (3 answers, 2 peer reviews)', () => {
    const conditions = mentorPathConditions({
      trackCompleted: true,
      helpfulAnswers: 0,
      helpfulPeerReviews: 0,
    });
    expect(conditions.map((c) => c.need)).toEqual([1, 3, 2]);
  });
});

describe('mentorPathState and applyRefusal', () => {
  it('shows the button only to an eligible member with nothing pending', () => {
    const state = mentorPathState({ eligible: true, isTrackMentor: false, hasPending: false });
    expect(state).toBe('can_apply');
    expect(applyRefusal(state)).toBeNull();
  });

  it('hides it from a mentor of the track, even with an old pending application', () => {
    const state = mentorPathState({ eligible: true, isTrackMentor: true, hasPending: true });
    expect(state).toBe('mentor');
    expect(applyRefusal(state)).toContain('mentor');
  });

  it('allows one open application per track', () => {
    const state = mentorPathState({ eligible: true, isTrackMentor: false, hasPending: true });
    expect(state).toBe('pending');
    expect(applyRefusal(state)).toContain('chờ duyệt');
  });

  it('refuses a member who is not eligible', () => {
    const state = mentorPathState({ eligible: false, isTrackMentor: false, hasPending: false });
    expect(state).toBe('not_eligible');
    expect(applyRefusal(state)).toContain('chưa đủ điều kiện');
  });
});

describe('approveRefusal', () => {
  const ok = { status: 'pending', trackActive: true, applicantActive: true, isTrackMentor: false };

  it('allows a pending application of an active member on an active track', () => {
    expect(approveRefusal(ok)).toBeNull();
  });

  it('refuses an application another admin already decided', () => {
    expect(approveRefusal({ ...ok, status: 'approved' })).toBe(ALREADY_DECIDED);
    expect(approveRefusal({ ...ok, status: 'rejected' })).toBe(ALREADY_DECIDED);
  });

  it('refuses an archived track, an inactive account and a current mentor of the track', () => {
    expect(approveRefusal({ ...ok, trackActive: false })).toContain('lưu trữ');
    expect(approveRefusal({ ...ok, applicantActive: false })).toContain('không hoạt động');
    expect(approveRefusal({ ...ok, isTrackMentor: true })).toContain('đã phụ trách');
  });
});

describe('buildMentorPathView', () => {
  const day = (d: number) => new Date(Date.UTC(2026, 10, d, 3));
  const git = { id: 't-git', slug: 'git', title: 'Git', completedAt: day(10) };
  const sql = { id: 't-sql', slug: 'sql', title: 'SQL', completedAt: day(12) };

  it('shows the conditions even before the first completed track', () => {
    const view = buildMentorPathView({
      helpfulAnswers: 5,
      helpfulPeerReviews: 2,
      tracks: [],
      mentoringTrackIds: new Set(),
      applications: [],
    });
    expect(view.tracks).toEqual([]);
    expect(view.conditions[0]).toMatchObject({ key: 'track_completed', met: false });
  });

  it('gives each completed track its own state and latest application', () => {
    const view = buildMentorPathView({
      helpfulAnswers: 3,
      helpfulPeerReviews: 2,
      tracks: [git, sql],
      mentoringTrackIds: new Set(),
      applications: [
        {
          trackId: 't-git',
          status: 'rejected',
          createdAt: day(14),
          decidedAt: day(15),
          decisionNote: 'Thêm vài câu trả lời nữa nhé',
        },
        {
          trackId: 't-git',
          status: 'rejected',
          createdAt: day(11),
          decidedAt: day(11),
          decisionNote: null,
        },
        {
          trackId: 't-sql',
          status: 'pending',
          createdAt: day(13),
          decidedAt: null,
          decisionNote: null,
        },
      ],
    });
    expect(view.tracks.map((t) => [t.slug, t.state])).toEqual([
      ['git', 'can_apply'],
      ['sql', 'pending'],
    ]);
    expect(view.tracks[0].lastApplication).toEqual({
      status: 'rejected',
      createdAt: day(14).toISOString(),
      decidedAt: day(15).toISOString(),
      note: 'Thêm vài câu trả lời nữa nhé',
    });
    expect(view.tracks[0].completedAt).toBe(day(10).toISOString());
  });

  it('marks tracks the member already mentors, and the rest not eligible below the minimums', () => {
    const view = buildMentorPathView({
      helpfulAnswers: 0,
      helpfulPeerReviews: 0,
      tracks: [git, sql],
      mentoringTrackIds: new Set(['t-sql']),
      applications: [],
    });
    expect(view.tracks.map((t) => t.state)).toEqual(['not_eligible', 'mentor']);
    expect(view.tracks[0].lastApplication).toBeNull();
  });

  it('includes tracks an admin-assigned mentor mentors even before completing them (#195)', () => {
    const view = buildMentorPathView({
      helpfulAnswers: 0,
      helpfulPeerReviews: 0,
      tracks: [{ id: 't-sql', slug: 'sql', title: 'SQL', completedAt: null }],
      mentoringTrackIds: new Set(['t-sql']),
      applications: [],
    });
    expect(view.conditions[0]).toMatchObject({ key: 'track_completed', met: false });
    expect(view.tracks).toEqual([
      {
        slug: 'sql',
        title: 'SQL',
        completedAt: null,
        state: 'mentor',
        lastApplication: null,
      },
    ]);
  });
});
