import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import type { PeerModerationAction, PeerReportItem, PeerReviewView } from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { SubmissionReviewService } from '../submissions/submission-review.service';
import { PeopleReader } from '../users/people.reader';
import {
  assertAuthor,
  assertCanModerate,
  helpfulChange,
  moderationChange,
  reportChange,
} from './peer-feedback-rules';
import { toPeerReviewView, type StoredPeerReview } from './peer-review-rules';
import { PEER_REVIEW_SELECT } from './peer-review-row';
import {
  PeerReviewEvents,
  type PeerReviewModeratedEvent,
  type PeerReviewReportedEvent,
} from './peer-reviews.events';

/** How many open reports the review queue lists. */
const REPORTS_LIMIT = 50;

/**
 * What happens to a peer review after it is given (learning-hub#142, part 2): the
 * author's "Hữu ích" and report, and hide / show again / keep by staff. Rules are in
 * peer-feedback-rules.ts; the audit log hears about reports and moderation through
 * PeerReviewEvents. Every answer to the author is built for the author, so it never
 * names who wrote the advice.
 */
@Injectable()
export class PeerFeedbackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly submissions: SubmissionReviewService,
    private readonly people: PeopleReader,
    private readonly events: EventEmitter2,
    private readonly clock: Clock,
  ) {}

  async setHelpful(viewer: AuthUser, id: string, helpful: boolean): Promise<PeerReviewView> {
    const { row, authorId } = await this.load(id);
    assertAuthor(viewer, authorId, row);
    const change = helpfulChange(row, helpful, this.clock.now());
    const saved = change
      ? await this.write(id, { helpfulAt: row.helpfulAt, reportedAt: null, hiddenAt: null }, change)
      : row;
    return toPeerReviewView(saved, viewer, authorId, null, this.clock.now());
  }

  async report(viewer: AuthUser, id: string, reason: string | undefined): Promise<PeerReviewView> {
    const { row, authorId } = await this.load(id);
    assertAuthor(viewer, authorId, row);
    const change = reportChange(row, reason, this.clock.now());
    const saved = await this.write(
      id,
      { reportedAt: null, helpfulAt: null, hiddenAt: null },
      change,
    );
    await this.events.emitAsync(PeerReviewEvents.Reported, {
      peerReviewId: id,
      submissionId: row.submissionId,
      memberId: authorId,
      reviewerId: row.reviewerId,
      withReason: change.reportReason !== null,
    } satisfies PeerReviewReportedEvent);
    return toPeerReviewView(saved, viewer, authorId, null, this.clock.now());
  }

  async moderate(
    viewer: AuthUser,
    id: string,
    action: PeerModerationAction,
  ): Promise<PeerReviewView> {
    const { row, authorId } = await this.load(id);
    assertCanModerate(viewer, authorId);
    const change = moderationChange(row, action, this.clock.now());
    const saved = await this.write(
      id,
      { hiddenAt: row.hiddenAt, reportClosedAt: row.reportClosedAt },
      change,
    );
    await this.events.emitAsync(PeerReviewEvents.Moderated, {
      actorId: viewer.id,
      peerReviewId: id,
      submissionId: row.submissionId,
      memberId: authorId,
      reviewerId: row.reviewerId,
      action,
    } satisfies PeerReviewModeratedEvent);
    const people = await this.people.byIds([row.reviewerId]);
    return toPeerReviewView(
      saved,
      viewer,
      authorId,
      people.get(row.reviewerId) ?? null,
      this.clock.now(),
    );
  }

  /**
   * Open reports, oldest first, for the review queue. A mentor's own submission is left
   * out: they are its author and cannot moderate it.
   */
  async openReports(viewer: AuthUser): Promise<PeerReportItem[]> {
    const rows = await this.prisma.peerReview.findMany({
      where: { reportedAt: { not: null }, reportClosedAt: null, hiddenAt: null },
      orderBy: { reportedAt: 'asc' },
      take: REPORTS_LIMIT,
      select: { id: true, submissionId: true, reportReason: true, reportedAt: true },
    });
    const subs = await this.submissions.authorsAndTitles(rows.map((r) => r.submissionId));
    const items: PeerReportItem[] = [];
    for (const r of rows) {
      const sub = subs.get(r.submissionId);
      if (!sub || sub.userId === viewer.id || !r.reportedAt) continue;
      items.push({
        peerReviewId: r.id,
        submissionId: r.submissionId,
        exerciseTitle: sub.exerciseTitle,
        reason: r.reportReason,
        reportedAt: r.reportedAt.toISOString(),
      });
    }
    return items;
  }

  private async load(id: string): Promise<{ row: StoredPeerReview; authorId: string }> {
    const row = await this.prisma.peerReview.findUnique({
      where: { id },
      select: PEER_REVIEW_SELECT,
    });
    if (!row) throw DomainError.notFound('Peer review');
    const owner = await this.submissions.owner(row.submissionId);
    return { row, authorId: owner.userId };
  }

  /**
   * Writes `change` only if the row still holds `expected` (what the rule decided on).
   * Two clicks or two mentors at once: one write wins, the other gets 409 and no event.
   */
  private async write(
    id: string,
    expected: Prisma.PeerReviewWhereInput,
    change: Prisma.PeerReviewUpdateManyMutationInput,
  ): Promise<StoredPeerReview> {
    const { count } = await this.prisma.peerReview.updateMany({
      where: { id, ...expected },
      data: change,
    });
    if (count === 0) {
      throw DomainError.conflict('Góp ý này vừa thay đổi. Hãy tải lại trang rồi thử lại.');
    }
    const saved = await this.prisma.peerReview.findUnique({
      where: { id },
      select: PEER_REVIEW_SELECT,
    });
    if (!saved) throw DomainError.notFound('Peer review');
    return saved;
  }
}
