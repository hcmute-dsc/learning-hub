import { QA_DAILY_LIMIT } from '@hub/shared';
import {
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
