import { PEER_REVIEW_DAILY_LIMIT, type Role } from '@hub/shared';
import { DomainError } from '../../common/errors';
import {
  assertCanGive,
  assertCanRead,
  giveBlocker,
  matchRubric,
  pickCandidate,
  toPeerReviewView,
  vnDayStart,
  type StoredPeerReview,
} from './peer-review-rules';

const viewer = (id: string, ...roles: Role[]) => ({ id, roles: ['member', ...roles] as Role[] });
const AN = viewer('an');
const BINH = viewer('binh');
const MENTOR = viewer('chau', 'mentor');

function statusOf(fn: () => unknown): number | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof DomainError ? e.status : -1;
  }
}

const give = (over: Partial<Parameters<typeof assertCanGive>[1]> = {}) => ({
  exerciseType: 'project',
  hasApproved: true,
  doneToday: 0,
  submission: { userId: 'binh', status: 'awaiting_review' },
  alreadyGiven: false,
  ...over,
});

describe('giveBlocker / assertCanGive', () => {
  it('lets a member who completed the project advise another member’s waiting work', () => {
    expect(giveBlocker(give())).toBeNull();
    expect(statusOf(() => assertCanGive(AN, give()))).toBeNull();
  });

  it('refuses your own submission and members who have not completed it (403)', () => {
    expect(statusOf(() => assertCanGive(BINH, give()))).toBe(403);
    expect(statusOf(() => assertCanGive(AN, give({ hasApproved: false })))).toBe(403);
  });

  it('refuses other exercise types, finished work, a second review and the daily limit (409)', () => {
    expect(giveBlocker(give({ exerciseType: 'quiz' }))).toMatch(/project/);
    expect(statusOf(() => assertCanGive(AN, give({ exerciseType: 'quiz' })))).toBe(409);
    const approved = { userId: 'binh', status: 'approved' };
    expect(statusOf(() => assertCanGive(AN, give({ submission: approved })))).toBe(409);
    expect(statusOf(() => assertCanGive(AN, give({ alreadyGiven: true })))).toBe(409);
    const full = give({ doneToday: PEER_REVIEW_DAILY_LIMIT });
    expect(giveBlocker(full)).toMatch(/Hôm nay/);
    expect(statusOf(() => assertCanGive(AN, full))).toBe(409);
  });
});

describe('vnDayStart', () => {
  it('resets at 00:00 Vietnam time, which is 17:00 UTC the day before', () => {
    expect(vnDayStart(new Date('2026-12-01T16:59:00Z')).toISOString()).toBe(
      '2026-11-30T17:00:00.000Z',
    );
    expect(vnDayStart(new Date('2026-12-01T17:00:00Z')).toISOString()).toBe(
      '2026-12-01T17:00:00.000Z',
    );
  });
});

describe('matchRubric', () => {
  const rubric = [{ criterion: 'Đúng yêu cầu' }, { criterion: 'Code sạch' }];

  it('keeps one trimmed note per rubric line, empty notes allowed', () => {
    const notes = [
      { criterion: 'Đúng yêu cầu', note: '  Tốt  ' },
      { criterion: 'Code sạch', note: '' },
    ];
    expect(matchRubric(rubric, notes)).toEqual([
      { criterion: 'Đúng yêu cầu', note: 'Tốt' },
      { criterion: 'Code sạch', note: '' },
    ]);
  });

  it('rejects missing, extra or reordered lines (422)', () => {
    const one = [{ criterion: 'Đúng yêu cầu', note: 'x' }];
    expect(statusOf(() => matchRubric(rubric, one))).toBe(422);
    const swapped = [
      { criterion: 'Code sạch', note: '' },
      { criterion: 'Đúng yêu cầu', note: '' },
    ];
    expect(statusOf(() => matchRubric(rubric, swapped))).toBe(422);
  });
});

describe('who reads', () => {
  it('lets the author and staff read; other members get 403', () => {
    expect(statusOf(() => assertCanRead(BINH, 'binh'))).toBeNull();
    expect(statusOf(() => assertCanRead(MENTOR, 'binh'))).toBeNull();
    expect(statusOf(() => assertCanRead(AN, 'binh'))).toBe(403);
  });
});

describe('toPeerReviewView', () => {
  const row: StoredPeerReview = {
    id: 'p1',
    submissionId: 's1',
    reviewerId: 'an',
    notes: [{ criterion: 'Đúng yêu cầu', note: 'Tốt' }, { bad: true }],
    summary: 'Ổn',
    createdAt: new Date('2026-12-01T03:00:00Z'),
    helpfulAt: null,
    reportedAt: null,
    reportReason: null,
    reportClosedAt: null,
    hiddenAt: null,
  };
  const an = { id: 'an', githubLogin: 'an', displayName: 'An', avatarUrl: null };
  const NOW = new Date('2026-12-02T03:00:00Z'); // 10:00 Vietnam time

  it('keeps the reviewer anonymous to the author and skips malformed notes', () => {
    const view = toPeerReviewView(row, BINH, 'binh', an, NOW);
    expect(view.reviewer).toBeNull();
    expect(view.isMine).toBe(false);
    expect(view.notes).toEqual([{ criterion: 'Đúng yêu cầu', note: 'Tốt' }]);
  });

  it('names the reviewer for staff, but not for a mentor reading their own submission', () => {
    expect(toPeerReviewView(row, MENTOR, 'binh', an, NOW).reviewer).toEqual(an);
    expect(toPeerReviewView(row, MENTOR, 'chau', an, NOW).reviewer).toBeNull();
    expect(toPeerReviewView(row, AN, 'binh', an, NOW).isMine).toBe(true);
  });

  it('lets the author react and staff moderate, never both, and nobody else', () => {
    expect(toPeerReviewView(row, BINH, 'binh', an, NOW)).toMatchObject({
      canReact: true,
      canModerate: false,
    });
    expect(toPeerReviewView(row, MENTOR, 'binh', an, NOW)).toMatchObject({
      canReact: false,
      canModerate: true,
    });
    expect(toPeerReviewView(row, MENTOR, 'chau', an, NOW)).toMatchObject({
      canReact: true,
      canModerate: false,
    });
    expect(toPeerReviewView(row, AN, 'binh', an, NOW)).toMatchObject({
      canReact: false,
      canModerate: false,
    });
  });

  it('shows the report, the helpful mark and whether it is already counted', () => {
    const reported = {
      ...row,
      reportedAt: new Date('2026-12-02T01:00:00Z'),
      reportReason: 'Lời lẽ khó nghe',
    };
    expect(toPeerReviewView(reported, MENTOR, 'binh', an, NOW).report).toEqual({
      reason: 'Lời lẽ khó nghe',
      reportedAt: '2026-12-02T01:00:00.000Z',
      open: true,
    });
    const hidden = { ...reported, hiddenAt: NOW };
    expect(toPeerReviewView(hidden, MENTOR, 'binh', an, NOW)).toMatchObject({
      hidden: true,
      report: { open: false },
    });
    // 16:59 UTC on 1/12 is 23:59 Vietnam time: yesterday, so already counted.
    const yesterday = { ...row, helpfulAt: new Date('2026-12-01T16:59:00Z') };
    expect(toPeerReviewView(yesterday, BINH, 'binh', an, NOW)).toMatchObject({
      helpful: true,
      helpfulLocked: true,
    });
    const today = { ...row, helpfulAt: new Date('2026-12-01T17:00:00Z') };
    expect(toPeerReviewView(today, BINH, 'binh', an, NOW).helpfulLocked).toBe(false);
  });
});

describe('pickCandidate', () => {
  const rows = [{ id: 'old' }, { id: 'mid' }, { id: 'new' }];

  it('offers the waiting submission with the fewest reviews, oldest on a tie', () => {
    expect(pickCandidate(rows, new Map(), new Set())?.id).toBe('old');
    expect(pickCandidate(rows, new Map([['old', 2]]), new Set())?.id).toBe('mid');
  });

  it('skips submissions the viewer already reviewed, and may find none', () => {
    expect(pickCandidate(rows, new Map(), new Set(['old']))?.id).toBe('mid');
    expect(pickCandidate(rows, new Map(), new Set(['old', 'mid', 'new']))).toBeNull();
  });
});
