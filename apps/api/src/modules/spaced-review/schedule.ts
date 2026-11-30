import { SPACED_REVIEW_INTERVAL_DAYS } from '@hub/shared';

/**
 * Scheduler of "Ôn tập 5 phút" (learning-hub#141). Pure functions, tested in schedule.spec.ts.
 *
 * Days are Vietnam calendar days written as "YYYY-MM-DD" (UTC+7, no DST), so "due tomorrow"
 * means after midnight in Vietnam, whatever the server's time zone.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const LAST_STEP = SPACED_REVIEW_INTERVAL_DAYS.length - 1;

/** The Vietnam day of this moment. */
export function vietnamDay(at: Date): string {
  return new Date(at.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** A `date` column (midnight UTC in Prisma) as a day, and back. */
export const dayOf = (date: Date): string => date.toISOString().slice(0, 10);
export const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`);

export interface NextReview {
  step: number;
  intervalDays: number;
  dueOn: string;
}

/**
 * After an answer on `today`: right → wait the interval of the card's step (1, 3, 7, then
 * 21 days again and again) and move one step up; wrong → back to step 0, due tomorrow.
 */
export function nextReview(step: number, correct: boolean, today: string): NextReview {
  if (!correct) {
    return { step: 0, intervalDays: SPACED_REVIEW_INTERVAL_DAYS[0], dueOn: addDays(today, 1) };
  }
  const current = Math.min(Math.max(step, 0), LAST_STEP);
  const intervalDays = SPACED_REVIEW_INTERVAL_DAYS[current];
  return {
    step: Math.min(current + 1, LAST_STEP),
    intervalDays,
    dueOn: addDays(today, intervalDays),
  };
}

/** A card that exists, reduced to what planning needs. */
export interface PlannedCard {
  key: string;
  dueOn: string;
  /** Vietnam day of the last answer, null or missing before the first one */
  reviewedOn?: string | null;
}

export interface SessionPlan {
  /** candidate keys to create now (due today), in the order they will be shown */
  create: string[];
  /** keys of today's session: due cards first (oldest due first), then new ones */
  session: string[];
  /** every card due today, new ones included */
  dueCount: number;
}

/**
 * Today's session. Only cards whose source still exists (`candidates`) count. New cards are
 * added only to fill the day up to `size` cards: the cards already answered today count too,
 * so finishing a session and opening the page again does not start another 10 new cards.
 * A member who comes back after weeks gets their old cards first instead of a pile of new ones.
 */
export function planSession(
  existing: PlannedCard[],
  candidates: string[],
  today: string,
  size: number,
): SessionPlan {
  const live = new Set(candidates);
  const known = new Set(existing.map((card) => card.key));
  const due = existing
    .filter((card) => live.has(card.key) && card.dueOn <= today)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.key.localeCompare(b.key));
  const answeredToday = existing.filter((card) => card.reviewedOn === today).length;
  const fresh = candidates.filter((key) => !known.has(key));
  const create = fresh.slice(0, Math.max(0, size - answeredToday - due.length));
  return {
    create,
    session: [...due.map((card) => card.key), ...create].slice(0, size),
    dueCount: due.length + create.length,
  };
}

/** a1, b1, a2, b2…: new cards mix glossary terms and quiz questions instead of one kind first. */
export function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]);
    if (i < b.length) out.push(b[i]);
  }
  return out;
}
