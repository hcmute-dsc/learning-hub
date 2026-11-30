import { QA_DAILY_LIMIT, type QaTarget, type QuestionStatus, type Role } from '@hub/shared';
import { DomainError } from '../../common/errors';

/**
 * Rules of "Hỏi đáp" (learning-hub#139). Pure functions, tested in qa-rules.spec.ts.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Mentors and admins moderate (hide posts) and always see answers on exercises. */
export function isQaStaff(roles: readonly Role[]): boolean {
  return roles.includes('mentor') || roles.includes('admin');
}

/** Start of the 24 hours counted by the daily limit. */
export function dailyLimitSince(now: Date): Date {
  return new Date(now.getTime() - DAY_MS);
}

/**
 * At most QA_DAILY_LIMIT posts (questions plus answers) per member in 24 hours, so one
 * person (or a script with their cookie) cannot flood a lesson. `postedLastDay` = posts
 * already written since `dailyLimitSince(now)`.
 */
export function assertUnderDailyLimit(postedLastDay: number, limit = QA_DAILY_LIMIT): void {
  if (postedLastDay >= limit) {
    throw new DomainError(
      'RATE_LIMITED',
      429,
      `Bạn đã đăng ${limit} câu hỏi và câu trả lời trong 24 giờ qua. Hãy thử lại sau nhé.`,
    );
  }
}

/**
 * Spoilers: answers under an exercise often contain the solution, so a member sees them
 * only once they completed that exercise. Staff always see them, and everyone sees their
 * own answers. The asker sees the answers to their own question: they asked because they
 * are stuck on this exercise, and the answers were written for them (the bell sends them
 * there). Lessons have nothing to spoil.
 */
export function canSeeAnswerBody(v: {
  kind: QaTarget;
  staff: boolean;
  completed: boolean;
  isAuthor: boolean;
  isAsker: boolean;
}): boolean {
  return v.kind === 'lesson' || v.staff || v.completed || v.isAuthor || v.isAsker;
}

/** The asker and staff mark a question resolved and an answer helpful. */
export function canResolve(v: { staff: boolean; isAsker: boolean }): boolean {
  return v.staff || v.isAsker;
}

/** Members never see hidden posts; staff see them, marked, so they can show them again. */
export function isVisible(v: { hidden: boolean; staff: boolean }): boolean {
  return v.staff || !v.hidden;
}

/** A hidden question takes no answers and no status change except "show again". */
export function assertNotHidden(status: QuestionStatus): void {
  if (status === 'hidden') throw DomainError.notFound('Question');
}

/** Status after "hide" or "show again": a question shown again starts open. */
export function statusAfterHide(hidden: boolean): QuestionStatus {
  return hidden ? 'hidden' : 'open';
}

/** Resolve or reopen: only between open and resolved, and a repeat is a 409. */
export function assertResolveChange(from: QuestionStatus, resolved: boolean): QuestionStatus {
  assertNotHidden(from);
  const to: QuestionStatus = resolved ? 'resolved' : 'open';
  if (from === to) {
    throw DomainError.conflict(resolved ? 'Câu hỏi đã được giải quyết.' : 'Câu hỏi đang mở.');
  }
  return to;
}

/** The asker hears about a new answer, unless they answered their own question. */
export function notifiesAsker(askerId: string, answererId: string): boolean {
  return askerId !== answererId;
}

/**
 * Order on the page: open questions without a visible answer first (they need help),
 * then the newest first. `answerCount` counts answers the viewer can see.
 */
export function orderQuestions<
  T extends { status: QuestionStatus; answerCount: number; createdAt: Date; id: string },
>(questions: T[]): T[] {
  const waiting = (q: T) => (q.status === 'open' && q.answerCount === 0 ? 0 : 1);
  return [...questions].sort(
    (a, b) =>
      waiting(a) - waiting(b) ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      b.id.localeCompare(a.id),
  );
}

/** Where the question is in the web app (its card has id `q-<id>`). */
export function questionLink(kind: QaTarget, targetId: string, questionId: string): string {
  const page = kind === 'lesson' ? 'lessons' : 'exercises';
  return `/${page}/${targetId}#q-${questionId}`;
}
