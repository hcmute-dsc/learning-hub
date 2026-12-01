import { QA_DAILY_LIMIT, QA_HELPER_MIN } from '@hub/shared';
import {
  alreadyReported,
  assertCanReport,
  excerpt,
  groupReports,
  isHelper,
  unansweredScope,
  unansweredWhere,
  assertResolveChange,
  assertUnderDailyLimit,
  canResolve,
  canSeeAnswerBody,
  dailyLimitSince,
  isQaStaff,
  isVisible,
  notifiesAsker,
  orderQuestions,
  questionLink,
  statusAfterHide,
} from './qa-rules';

describe('qa rules (learning-hub#139)', () => {
  it('treats mentors and admins as staff', () => {
    expect(isQaStaff(['member'])).toBe(false);
    expect(isQaStaff(['member', 'mentor'])).toBe(true);
    expect(isQaStaff(['admin'])).toBe(true);
    expect(isQaStaff(['content_maintainer'])).toBe(false);
  });

  it('hides exercise answers until the viewer completed the exercise', () => {
    const member = { staff: false, completed: false, isAuthor: false, isAsker: false };
    expect(canSeeAnswerBody({ kind: 'exercise', ...member })).toBe(false);
    expect(canSeeAnswerBody({ kind: 'exercise', ...member, completed: true })).toBe(true);
    expect(canSeeAnswerBody({ kind: 'exercise', ...member, staff: true })).toBe(true);
    expect(canSeeAnswerBody({ kind: 'exercise', ...member, isAuthor: true })).toBe(true);
    // the stuck asker reads the answers to their own question (the bell sends them there)
    expect(canSeeAnswerBody({ kind: 'exercise', ...member, isAsker: true })).toBe(true);
    expect(canSeeAnswerBody({ kind: 'lesson', ...member })).toBe(true);
  });

  it('lets the asker and staff resolve, and hides hidden posts from members only', () => {
    expect(canResolve({ staff: false, isAsker: true })).toBe(true);
    expect(canResolve({ staff: true, isAsker: false })).toBe(true);
    expect(canResolve({ staff: false, isAsker: false })).toBe(false);
    expect(isVisible({ hidden: true, staff: false })).toBe(false);
    expect(isVisible({ hidden: true, staff: true })).toBe(true);
    expect(isVisible({ hidden: false, staff: false })).toBe(true);
  });

  it('moves a question between open and resolved only', () => {
    expect(assertResolveChange('open', true)).toBe('resolved');
    expect(assertResolveChange('resolved', false)).toBe('open');
    expect(() => assertResolveChange('resolved', true)).toThrow(
      expect.objectContaining({ status: 409 }),
    );
    expect(() => assertResolveChange('hidden', true)).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    expect(statusAfterHide(true)).toBe('hidden');
    expect(statusAfterHide(false)).toBe('open');
  });

  it('limits posts per 24 hours', () => {
    expect(dailyLimitSince(new Date('2026-12-02T10:00:00Z'))).toEqual(
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(() => assertUnderDailyLimit(QA_DAILY_LIMIT - 1)).not.toThrow();
    expect(() => assertUnderDailyLimit(QA_DAILY_LIMIT)).toThrow(
      expect.objectContaining({ status: 429, code: 'RATE_LIMITED' }),
    );
  });

  it('rings the asker only for answers from someone else', () => {
    expect(notifiesAsker('an', 'binh')).toBe(true);
    expect(notifiesAsker('an', 'an')).toBe(false);
  });

  it('puts unanswered open questions first, then the newest', () => {
    const q = (id: string, day: number, answerCount: number, status = 'open' as const) => ({
      id,
      status,
      answerCount,
      createdAt: new Date(`2026-12-0${day}T00:00:00Z`),
    });
    const ordered = orderQuestions([
      q('old-answered', 1, 2),
      q('new-answered', 4, 1),
      q('old-waiting', 2, 0),
      { ...q('resolved-empty', 5, 0), status: 'resolved' as const },
      q('new-waiting', 3, 0),
    ]);
    expect(ordered.map((x) => x.id)).toEqual([
      'new-waiting',
      'old-waiting',
      'resolved-empty',
      'new-answered',
      'old-answered',
    ]);
  });

  it('links to the question card on its page', () => {
    expect(questionLink('lesson', 'l1', 'q1')).toBe('/lessons/l1#q-q1');
    expect(questionLink('exercise', 'e1', 'q1')).toBe('/exercises/e1#q-q1');
  });
});

describe('qa rules, part 2: reports, unanswered, helpers (learning-hub#139)', () => {
  const ok = { post: 'answer' as const, hidden: false, isAuthor: false, bodyVisible: true };

  const statusOf = (v: Parameters<typeof assertCanReport>[0]) => {
    try {
      assertCanReport(v);
      return null;
    } catch (err) {
      return (err as { status: number }).status;
    }
  };

  it('lets a member report a post they can read, never their own', () => {
    expect(statusOf(ok)).toBeNull();
    expect(statusOf({ ...ok, isAuthor: true })).toBe(403);
    expect(statusOf({ ...ok, hidden: true })).toBe(404);
    expect(statusOf({ ...ok, bodyVisible: false })).toBe(403);
    expect(alreadyReported()).toMatchObject({ status: 409 });
  });

  it('cuts post text to one short line', () => {
    expect(excerpt('  Một\n\ndòng   ngắn ')).toBe('Một dòng ngắn');
    const long = excerpt('x'.repeat(300), 50);
    expect(long).toHaveLength(50);
    expect(long.endsWith('…')).toBe(true);
  });

  it('groups reports by post, the oldest report first', () => {
    const at = (m: number) => new Date(Date.UTC(2026, 11, 1, 0, m));
    const groups = groupReports([
      { post: 'answer' as const, postId: 'a1', createdAt: at(5) },
      { post: 'question' as const, postId: 'q1', createdAt: at(1) },
      { post: 'answer' as const, postId: 'a1', createdAt: at(2) },
    ]);
    expect(groups.map((g) => [g.postId, g.reports.length])).toEqual([
      ['q1', 1],
      ['a1', 2],
    ]);
    expect(groups[1].reports[0].createdAt).toEqual(at(2));
  });

  it('scopes unanswered questions: admins all tracks, mentors their own', () => {
    const tracks = [{ id: 't1' }];
    expect(unansweredScope(['member', 'admin'], tracks)).toBe('all');
    expect(unansweredScope(['member', 'mentor'], tracks)).toBe(tracks);
    expect(unansweredWhere('all')).toEqual({
      status: 'open',
      answers: { none: { hidden: false } },
      track: { status: 'active' },
    });
    expect(unansweredWhere(['t1'])).toMatchObject({ trackId: { in: ['t1'] } });
  });

  it('gives the helper label from the first helpful answer', () => {
    expect(isHelper(0)).toBe(false);
    expect(isHelper(QA_HELPER_MIN)).toBe(true);
    expect(isHelper(2, 3)).toBe(false);
  });
});
