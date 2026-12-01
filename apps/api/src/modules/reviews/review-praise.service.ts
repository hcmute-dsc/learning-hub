import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ReviewPraiseView } from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { SubmissionReviewService } from '../submissions/submission-review.service';
import { ReviewRecords } from './review-records';
import { assertCanPraise, praiseChange } from './review-rules';
import { ReviewEvents, type ReviewPraiseEvent } from './reviews.events';

const view = (praisedAt: Date | null): ReviewPraiseView => ({
  praisedAt: praisedAt?.toISOString() ?? null,
});

/**
 * "Khen bài này" on an approved review (learning-hub#156). The weekly club digest names
 * the work praised in its week (club-week.reader.ts). Praise can be taken back at any
 * time: a digest already on Discord is a snapshot and only changes when an admin presses
 * "Cập nhật". Who may praise is in review-rules.ts; the audit log listens to PraiseChanged.
 */
@Injectable()
export class ReviewPraiseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: ReviewRecords,
    private readonly submissions: SubmissionReviewService,
    private readonly events: EventEmitter2,
    private readonly clock: Clock,
  ) {}

  async setPraised(
    viewer: AuthUser,
    reviewId: string,
    praised: boolean,
  ): Promise<ReviewPraiseView> {
    const review = await this.records.findById(reviewId);
    if (!review) throw DomainError.notFound('Review');
    const owner = await this.submissions.owner(review.submissionId);
    assertCanPraise(viewer, review, owner.userId);

    const change = praiseChange(review.praisedAt, praised);
    if (!change) return view(review.praisedAt);

    const praisedAt = change === 'praise' ? this.clock.now() : null;
    // Only from the state just read: of two clicks at once, one changes the row.
    const updated = await this.prisma.review.updateMany({
      where: {
        id: review.id,
        status: 'approved',
        praisedAt: change === 'praise' ? null : { not: null },
      },
      data: { praisedAt },
    });
    if (updated.count === 0) {
      // Someone else changed it in between: answer with what is stored now, no event.
      const now = await this.records.findById(reviewId);
      return view(now?.praisedAt ?? null);
    }

    const event: ReviewPraiseEvent = {
      reviewId: review.id,
      submissionId: review.submissionId,
      memberId: owner.userId,
      reviewerId: review.reviewerId,
      actorId: viewer.id,
      praised: change === 'praise',
    };
    await this.events.emitAsync(ReviewEvents.PraiseChanged, event);
    return view(praisedAt);
  }
}
