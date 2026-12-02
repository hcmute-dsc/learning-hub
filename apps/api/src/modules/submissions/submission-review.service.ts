import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import type { SubmissionStatus } from '@hub/shared';
import { DomainError } from '../../common/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CatalogReader, type ExerciseContext } from '../catalog/catalog.reader';
import { projectSpec } from './exercise-spec';
import { SubmissionEvents, type SubmissionEvent } from './submissions.events';

/** How many waiting submissions the queue shows at most (oldest first). */
const QUEUE_LIMIT = 200;

/** A submission with the fields the review pages need. */
export interface SubmissionForReview {
  id: string;
  userId: string;
  exerciseId: string;
  attempt: number;
  status: SubmissionStatus;
  sourceUrl: string | null;
  note: string | null;
  submittedAt: Date;
}

/** One row of the review queue: the submission plus exercise and track titles. */
export interface QueuedSubmission extends SubmissionForReview {
  exercise: { id: string; title: string };
  track: { slug: string; title: string };
}

const REVIEW_SELECT = {
  id: true,
  userId: true,
  exerciseId: true,
  attempt: true,
  status: true,
  sourceUrl: true,
  note: true,
  submittedAt: true,
} as const;

type ReviewOutcome = 'approved' | 'changes_requested';

/** The rubric lines of a project exercise; other types have none. */
function rubricOf(exercise: ExerciseContext): { criterion: string; weight: number }[] {
  if (exercise.type !== 'project') return [];
  return projectSpec(exercise.spec).rubric.map((r) => ({
    criterion: r.criterion,
    weight: r.weight,
  }));
}

/** Review queue filters: a track slug, one member's login, and/or a set of mentee user ids. */
export interface QueueFilter {
  track?: string;
  mentee?: string;
  userIds?: string[];
}

/** The `where` of the review queue (exported for its unit test). */
export function awaitingReviewWhere(filter: QueueFilter): Prisma.SubmissionWhereInput {
  return {
    status: 'awaiting_review',
    ...(filter.track ? { exercise: { module: { track: { slug: filter.track } } } } : {}),
    // GitHub logins are case-insensitive, and people type them both ways.
    ...(filter.mentee
      ? { user: { githubLogin: { equals: filter.mentee, mode: 'insensitive' as const } } }
      : {}),
    ...(filter.userIds !== undefined ? { userId: { in: filter.userIds } } : {}),
  };
}

/**
 * The part of the submissions module that the reviews module uses (E7). Submissions
 * stay the owner of their table and their status: reviews never write `submissions`
 * directly, they call `recordReviewOutcome`.
 */
@Injectable()
export class SubmissionReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogReader,
    private readonly events: EventEmitter2,
  ) {}

  /** How many submissions wait for a mentor and since when (admin overview, no names). */
  async reviewBacklog(): Promise<{ waiting: number; oldestSubmittedAt: Date | null }> {
    const [waiting, oldest] = await Promise.all([
      this.prisma.submission.count({ where: { status: 'awaiting_review' } }),
      this.prisma.submission.findFirst({
        where: { status: 'awaiting_review' },
        orderBy: { submittedAt: 'asc' },
        select: { submittedAt: true },
      }),
    ]);
    return { waiting, oldestSubmittedAt: oldest?.submittedAt ?? null };
  }

  /** Submissions of any kind made at or after `since` (admin overview activity). */
  countSubmittedSince(since: Date): Promise<number> {
    return this.prisma.submission.count({ where: { submittedAt: { gte: since } } });
  }

  /**
   * Project submissions waiting for a mentor, oldest first (partial index on submitted_at),
   * optionally only one track and/or one member.
   */
  async awaitingReview(filter: QueueFilter = {}): Promise<QueuedSubmission[]> {
    const rows = await this.prisma.submission.findMany({
      where: awaitingReviewWhere(filter),
      orderBy: { submittedAt: 'asc' },
      take: QUEUE_LIMIT,
      select: {
        ...REVIEW_SELECT,
        exercise: {
          select: {
            id: true,
            title: true,
            module: { select: { track: { select: { slug: true, title: true } } } },
          },
        },
      },
    });
    return rows.map(({ exercise, ...row }) => ({
      ...row,
      status: row.status as SubmissionStatus,
      exercise: { id: exercise.id, title: exercise.title },
      track: exercise.module.track,
    }));
  }

  /**
   * Counts over every waiting submission that matches the filter (not only the first
   * QUEUE_LIMIT rows). `overdueBefore`: submitted earlier than this = over the target.
   */
  async awaitingReviewCounts(
    filter: QueueFilter,
    overdueBefore: Date,
  ): Promise<{ waiting: number; claimed: number; overTarget: number }> {
    const where = awaitingReviewWhere(filter);
    const [waiting, claimed, overTarget] = await Promise.all([
      this.prisma.submission.count({ where }),
      this.prisma.submission.count({
        where: { ...where, reviews: { some: { status: 'in_progress' } } },
      }),
      this.prisma.submission.count({ where: { ...where, submittedAt: { lt: overdueBefore } } }),
    ]);
    return { waiting, claimed, overTarget };
  }

  /** Waiting submissions nobody has claimed, excluding the viewer's own (#97, #217). */
  unclaimedCount(exceptUserId: string): Promise<number> {
    return this.prisma.submission.count({
      where: {
        ...awaitingReviewWhere({}),
        userId: { not: exceptUserId },
        reviews: { none: { status: 'in_progress' } },
      },
    });
  }

  /** userId → when they last submitted anything (mentor dashboard: inactive mentees). */
  async lastSubmittedFor(userIds: string[]): Promise<{ userId: string; at: Date | null }[]> {
    if (!userIds.length) return [];
    const rows = await this.prisma.submission.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds } },
      _max: { submittedAt: true },
    });
    return rows.map((r) => ({ userId: r.userId, at: r._max.submittedAt }));
  }

  /**
   * Who submitted and for which exercise: what the conversation on a review needs
   * (learning-hub#41). 404 when the submission is gone.
   */
  async owner(submissionId: string): Promise<{ userId: string; exerciseId: string }> {
    const row = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      select: { userId: true, exerciseId: true },
    });
    if (!row) throw DomainError.notFound('Submission');
    return row;
  }

  /**
   * One submission, its exercise (with the rubric of a project) and the member's
   * earlier attempts, newest first. 404 when the submission or its exercise is gone.
   */
  async forReview(submissionId: string): Promise<{
    submission: SubmissionForReview;
    exercise: ExerciseContext;
    rubric: { criterion: string; weight: number }[];
    earlierAttempts: SubmissionForReview[];
  }> {
    const row = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      select: REVIEW_SELECT,
    });
    if (!row) throw DomainError.notFound('Submission');
    const [exercise, earlier] = await Promise.all([
      this.catalog.exercise(row.exerciseId),
      this.prisma.submission.findMany({
        where: { userId: row.userId, exerciseId: row.exerciseId, attempt: { lt: row.attempt } },
        orderBy: { attempt: 'desc' },
        select: REVIEW_SELECT,
      }),
    ]);
    const typed = (r: typeof row): SubmissionForReview => ({
      ...r,
      status: r.status as SubmissionStatus,
    });
    return {
      submission: typed(row),
      exercise,
      rubric: rubricOf(exercise),
      earlierAttempts: earlier.map(typed),
    };
  }

  /** The exercise and its project rubric (empty for other types); 404 when it is gone. */
  async exerciseWithRubric(
    exerciseId: string,
  ): Promise<{ exercise: ExerciseContext; rubric: { criterion: string; weight: number }[] }> {
    const exercise = await this.catalog.exercise(exerciseId);
    return { exercise, rubric: rubricOf(exercise) };
  }

  /** True once the member has an approved submission of the exercise (peer review, #142). */
  async hasApproved(userId: string, exerciseId: string): Promise<boolean> {
    const count = await this.prisma.submission.count({
      where: { userId, exerciseId, status: 'approved' },
    });
    return count > 0;
  }

  /** Who submitted and the exercise title, per submission id (peer review reports, #142). */
  async authorsAndTitles(
    submissionIds: string[],
  ): Promise<Map<string, { userId: string; exerciseTitle: string }>> {
    if (!submissionIds.length) return new Map();
    const rows = await this.prisma.submission.findMany({
      where: { id: { in: [...new Set(submissionIds)] } },
      select: { id: true, userId: true, exercise: { select: { title: true } } },
    });
    return new Map(rows.map((r) => [r.id, { userId: r.userId, exerciseTitle: r.exercise.title }]));
  }

  /** Oldest submissions of one exercise waiting for a mentor, except one member's (#142). */
  async awaitingForExercise(
    exerciseId: string,
    exceptUserId: string,
    take: number,
  ): Promise<SubmissionForReview[]> {
    const rows = await this.prisma.submission.findMany({
      where: { exerciseId, status: 'awaiting_review', userId: { not: exceptUserId } },
      orderBy: { submittedAt: 'asc' },
      take,
      select: REVIEW_SELECT,
    });
    return rows.map((r) => ({ ...r, status: r.status as SubmissionStatus }));
  }

  /**
   * A mentor finished a review: the submission becomes approved / changes_requested.
   * `alsoWrite` lets the reviews module save its own row in the same transaction, so
   * the review and the submission never disagree. Events go out after the commit, so
   * listeners (track completion, notifications) read the new status.
   * 409 when the submission is no longer waiting for review.
   */
  async recordReviewOutcome(
    submissionId: string,
    outcome: ReviewOutcome,
    alsoWrite: (tx: Prisma.TransactionClient) => Promise<void> = async () => {},
  ): Promise<SubmissionEvent> {
    const event = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.submission.updateMany({
        where: { id: submissionId, status: 'awaiting_review' },
        data: { status: outcome },
      });
      if (updated.count === 0) {
        throw DomainError.conflict('Bài nộp này không còn chờ review.');
      }
      await alsoWrite(tx);
      const row = await tx.submission.findUniqueOrThrow({
        where: { id: submissionId },
        select: { id: true, userId: true, exerciseId: true, status: true },
      });
      return {
        submissionId: row.id,
        userId: row.userId,
        exerciseId: row.exerciseId,
        status: row.status,
      };
    });

    const name =
      outcome === 'approved' ? SubmissionEvents.Approved : SubmissionEvents.ChangesRequested;
    await this.events.emitAsync(name, event);
    return event;
  }
}
