import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import {
  PEER_REVIEW_DAILY_LIMIT,
  type PeerReviewInput,
  type PeerReviewInvite,
  type PeerReviewView,
  type PersonRef,
} from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { SubmissionReviewService } from '../submissions/submission-review.service';
import { PeopleReader } from '../users/people.reader';
import {
  assertCanGive,
  assertCanRead,
  giveBlocker,
  matchRubric,
  pickCandidate,
  seesReviewer,
  toPeerReviewView,
  vnDayStart,
  type StoredPeerReview,
} from './peer-review-rules';
import { PEER_REVIEW_SELECT } from './peer-review-row';
import { PeerReviewEvents, type PeerReviewEvent } from './peer-reviews.events';

/** How many waiting submissions are looked at when picking one to offer. */
const CANDIDATE_POOL = 30;

/**
 * Peer review of project submissions (learning-hub#142). Owns `peer_reviews`; reads
 * submissions through SubmissionReviewService and never changes them. Rules are in
 * peer-review-rules.ts; the bell hears about it through PeerReviewEvents.
 */
@Injectable()
export class PeerReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly submissions: SubmissionReviewService,
    private readonly people: PeopleReader,
    private readonly events: EventEmitter2,
    private readonly clock: Clock,
  ) {}

  /** The "Góp ý cho bạn khác" panel on an exercise page: may I, and on which submission. */
  async invite(viewer: AuthUser, exerciseId: string): Promise<PeerReviewInvite> {
    const { exercise, rubric } = await this.submissions.exerciseWithRubric(exerciseId);
    const [hasApproved, doneToday] = await Promise.all([
      this.submissions.hasApproved(viewer.id, exerciseId),
      this.doneToday(viewer.id),
    ]);
    const blocker = giveBlocker({ exerciseType: exercise.type, hasApproved, doneToday });
    const invite: PeerReviewInvite = {
      completed: hasApproved,
      blocker,
      rubric: rubric.map((r) => ({ criterion: r.criterion })),
      doneToday,
      dailyLimit: PEER_REVIEW_DAILY_LIMIT,
      candidate: null,
    };
    if (blocker) return invite;

    const rows = await this.submissions.awaitingForExercise(exerciseId, viewer.id, CANDIDATE_POOL);
    const ids = rows.map((r) => r.id);
    const [mine, counts] = await Promise.all([
      this.prisma.peerReview.findMany({
        where: { reviewerId: viewer.id, submissionId: { in: ids } },
        select: { submissionId: true },
      }),
      this.prisma.peerReview.groupBy({
        by: ['submissionId'],
        where: { submissionId: { in: ids } },
        _count: { _all: true },
      }),
    ]);
    const picked = pickCandidate(
      rows,
      new Map(counts.map((c) => [c.submissionId, c._count._all])),
      new Set(mine.map((m) => m.submissionId)),
    );
    if (picked) {
      invite.candidate = {
        submissionId: picked.id,
        attempt: picked.attempt,
        sourceUrl: picked.sourceUrl,
        note: picked.note,
        submittedAt: picked.submittedAt.toISOString(),
      };
    }
    return invite;
  }

  async give(
    viewer: AuthUser,
    submissionId: string,
    input: PeerReviewInput,
  ): Promise<PeerReviewView> {
    const { submission, exercise, rubric } = await this.submissions.forReview(submissionId);
    const [hasApproved, alreadyGiven] = await Promise.all([
      this.submissions.hasApproved(viewer.id, exercise.id),
      this.prisma.peerReview.count({ where: { submissionId, reviewerId: viewer.id } }),
    ]);

    let row: StoredPeerReview;
    try {
      row = await this.prisma.$transaction(async (tx) => {
        // One member's peer reviews are counted and written one at a time: without the
        // lock, parallel posts on different submissions could all count 4 and all be
        // saved, past the daily limit. The lock ends with the transaction.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`peer-review:${viewer.id}`}, 0))`;
        const doneToday = await this.doneToday(viewer.id, tx);
        assertCanGive(viewer, {
          exerciseType: exercise.type,
          hasApproved,
          doneToday,
          submission,
          alreadyGiven: alreadyGiven > 0,
        });
        const notes = matchRubric(rubric, input.notes);
        return tx.peerReview.create({
          data: {
            id: newId(),
            submissionId,
            reviewerId: viewer.id,
            notes: notes as object[],
            summary: input.summary,
          },
          select: PEER_REVIEW_SELECT,
        });
      });
    } catch (err) {
      // Two clicks at once: the unique (submission, reviewer) keeps one.
      if (!isUniqueViolation(err)) throw err;
      throw DomainError.conflict('Bạn đã góp ý cho bài này rồi.');
    }
    await this.events.emitAsync(PeerReviewEvents.Given, {
      peerReviewId: row.id,
      submissionId,
      exerciseId: exercise.id,
      memberId: submission.userId,
      reviewerId: viewer.id,
    } satisfies PeerReviewEvent);
    return toPeerReviewView(row, viewer, submission.userId, null, this.clock.now());
  }

  /** Peer reviews of one submission, oldest first, for its author and for staff. */
  async list(viewer: AuthUser, submissionId: string): Promise<PeerReviewView[]> {
    const owner = await this.submissions.owner(submissionId);
    assertCanRead(viewer, owner.userId);
    const staff = seesReviewer(viewer, owner.userId);
    const rows = await this.prisma.peerReview.findMany({
      // Hidden advice is gone for the author; staff still see it, marked "Đã ẩn".
      where: staff ? { submissionId } : { submissionId, hiddenAt: null },
      orderBy: { createdAt: 'asc' },
      select: PEER_REVIEW_SELECT,
    });
    // Names are looked up for staff only: the author never receives them.
    const people = staff
      ? await this.people.byIds(rows.map((r) => r.reviewerId))
      : new Map<string, PersonRef>();
    const now = this.clock.now();
    return rows.map((row) =>
      toPeerReviewView(row, viewer, owner.userId, people.get(row.reviewerId) ?? null, now),
    );
  }

  /** Peer reviews given since 00:00 Vietnam time; `give` counts inside its transaction. */
  private doneToday(
    reviewerId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return db.peerReview.count({
      where: { reviewerId, createdAt: { gte: vnDayStart(this.clock.now()) } },
    });
  }
}
