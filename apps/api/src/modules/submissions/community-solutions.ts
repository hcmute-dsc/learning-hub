import {
  isSafeHttpsUrl,
  SHAREABLE_SOURCE_TYPES,
  type CommunitySolution,
  type CommunitySolutions,
  type ExerciseType,
  type PersonRef,
  type ShareableSourceType,
} from '@hub/shared';
import { DomainError } from '../../common/errors';
import { completesExercise } from './exercise-state';

/**
 * Rules of "Lời giải cộng đồng" (learning-hub#40). Pure functions, tested in
 * community-solutions.spec.ts; CommunitySolutionsService only loads rows and calls these.
 *
 * Who sees the list is `canSeeSolution` (hints.ts): the member completed the exercise, or
 * is a mentor/admin. It is the same rule as the reference solution and as answers in
 * "Hỏi đáp" (qa-rules.ts `canSeeAnswerBody`), so nothing is spoiled before solving.
 */

/** Most shared solutions shown under one exercise; enough for a club, keeps the page light. */
export const COMMUNITY_SOLUTIONS_LIMIT = 50;

/**
 * What the viewer gets: the count always (it tells a member that solutions wait for them),
 * the solutions only once `unlocked`, at most `limit` of them.
 */
export function communityView(
  all: CommunitySolution[],
  unlocked: boolean,
  limit = COMMUNITY_SOLUTIONS_LIMIT,
): CommunitySolutions {
  return {
    applies: true,
    unlocked,
    total: all.length,
    solutions: unlocked ? all.slice(0, limit) : [],
  };
}

/** Only code (and SQL, which is a code exercise) and project exercises have work to share. */
export function exerciseHasSolutions(type: ExerciseType): boolean {
  return type === 'code' || type === 'project';
}

export function isShareableSource(sourceType: string): sourceType is ShareableSourceType {
  return (SHAREABLE_SOURCE_TYPES as readonly string[]).includes(sourceType);
}

/**
 * A submission may be shared when it is a PR, commit or link that completed the exercise
 * (approved, or passed when no review is needed). A failed or waiting attempt is not a
 * solution, so it never goes on the list.
 */
export function canShareSubmission(row: {
  sourceType: string;
  status: string;
  requiresReview: boolean;
}): boolean {
  return isShareableSource(row.sourceType) && completesExercise(row.status, row.requiresReview);
}

/**
 * Turning sharing on needs a shareable submission (409 otherwise). Turning it off is always
 * allowed, so a member can take back anything they shared.
 */
export function assertCanShare(
  shared: boolean,
  row: { sourceType: string; status: string; requiresReview: boolean },
): void {
  if (shared && !canShareSubmission(row)) {
    throw DomainError.conflict(
      'Chỉ chia sẻ được bài nộp đã hoàn thành bài tập (link repo hoặc PR).',
    );
  }
}

/** A shared submission as loaded for the list, newest first. */
export interface SharedSubmissionRow {
  id: string;
  userId: string;
  sourceType: string;
  sourceUrl: string | null;
  status: string;
  submittedAt: Date;
  user: PersonRef;
}

/**
 * The list under an exercise: one solution per member, their newest shared submission
 * that still completes the exercise and has a safe https link. Older shared attempts of the
 * same member stay hidden, so a member who improved their solution is shown by the better
 * one, and the list is not filled by one person. `rows` must be newest first.
 */
export function pickCommunitySolutions(
  rows: SharedSubmissionRow[],
  viewerId: string,
  requiresReview: boolean,
): CommunitySolution[] {
  const seen = new Set<string>();
  const result: CommunitySolution[] = [];
  for (const row of rows) {
    if (seen.has(row.userId)) continue;
    if (!canShareSubmission({ ...row, requiresReview })) continue;
    if (!row.sourceUrl || !isSafeHttpsUrl(row.sourceUrl)) continue;
    seen.add(row.userId);
    result.push({
      submissionId: row.id,
      member: row.user,
      sourceType: row.sourceType as ShareableSourceType,
      sourceUrl: row.sourceUrl,
      submittedAt: row.submittedAt.toISOString(),
      mine: row.userId === viewerId,
    });
  }
  return result;
}
