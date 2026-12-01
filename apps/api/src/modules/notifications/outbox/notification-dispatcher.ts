import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from '../../../common/errors';
import { CatalogReader } from '../../catalog/catalog.reader';
import { messageRecipients } from '../../reviews/review-thread-rules';
import { UsersService } from '../../users/users.service';
import { DigestService } from '../digest/digest.service';
import {
  contentReportClosedNotice,
  mentorApplicationNotice,
  mentorAssignmentNotices,
  qaReplyNotice,
  peerReviewNotice,
  reviewCompletedNotice,
  reviewMessageNotice,
  reviewRequestedNotice,
  reviewThanksNotice,
  studyReminderNotice,
  trackPublishedNotice,
} from '../inbox/inbox-messages';
import { InboxService } from '../inbox/inbox.service';
import { CLUB_POSTER, type ClubPoster } from '../ports/notification-channel';
import { WeeklyLeaderboardService } from '../weekly-leaderboard/weekly-leaderboard.service';
import type { WeeklyPost } from '../weekly-leaderboard/weekly-post';
import {
  OutboxTypes,
  type ContentReportClosedPayload,
  type MentorApplicationPayload,
  type MentorAssignmentPayload,
  type QaReplyPayload,
  type PeerReviewPayload,
  type EmailDigestPayload,
  type ReviewCompletedPayload,
  type ReviewRequestedPayload,
  type ReviewThreadPayload,
  type StudyReminderPayload,
  type TrackPublishedPayload,
} from './outbox';

/**
 * Does the work of one outbox row (BACKEND-DESIGN "NotificationDispatcher"): find the
 * recipients, build the text, write the bell rows or send the email. Throws to ask the
 * worker for a retry.
 */
@Injectable()
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);

  constructor(
    private readonly catalog: CatalogReader,
    private readonly users: UsersService,
    private readonly inbox: InboxService,
    private readonly digest: DigestService,
    @Inject(CLUB_POSTER) private readonly poster: ClubPoster,
    private readonly weeklyLeaderboard: WeeklyLeaderboardService,
  ) {}

  async dispatch(eventId: bigint, type: string, payload: unknown): Promise<void> {
    try {
      await this.run(eventId, type, payload);
    } catch (err) {
      // The exercise was archived after the event: nothing to link to, so nothing to do.
      if (err instanceof DomainError && err.code === 'NOT_FOUND') return;
      throw err;
    }
  }

  private async run(eventId: bigint, type: string, payload: unknown): Promise<void> {
    switch (type) {
      case OutboxTypes.ReviewCompleted: {
        const p = payload as ReviewCompletedPayload;
        const exercise = await this.catalog.exercise(p.exerciseId);
        const notice = reviewCompletedNotice({
          exerciseId: p.exerciseId,
          exerciseTitle: exercise.title,
          trackTitle: exercise.track.title,
          outcome: p.outcome,
        });
        await this.inbox.deliver(eventId, [p.memberId], notice);
        return;
      }
      case OutboxTypes.ReviewMessage: {
        const p = payload as ReviewThreadPayload;
        const exercise = await this.catalog.exercise(p.exerciseId);
        // The member and the mentor, minus whoever wrote (review-thread-rules messageRecipients).
        for (const userId of messageRecipients(p.authorId, p)) {
          const notice = reviewMessageNotice({
            forMember: userId === p.memberId,
            exerciseId: p.exerciseId,
            submissionId: p.submissionId,
            exerciseTitle: exercise.title,
          });
          await this.inbox.deliver(eventId, [userId], notice);
        }
        return;
      }
      case OutboxTypes.ReviewThanks: {
        const p = payload as ReviewThreadPayload;
        const exercise = await this.catalog.exercise(p.exerciseId);
        const notice = reviewThanksNotice({
          exerciseId: p.exerciseId,
          submissionId: p.submissionId,
          exerciseTitle: exercise.title,
        });
        await this.inbox.deliver(eventId, [p.reviewerId], notice);
        return;
      }
      case OutboxTypes.ReviewRequested: {
        const p = payload as ReviewRequestedPayload;
        // Admins pass every @Roles('mentor') check, so they can open the review page too.
        const [exercise, reviewers] = await Promise.all([
          this.catalog.exercise(p.exerciseId),
          this.users.activeIds(['mentor', 'admin']),
        ]);
        const notice = reviewRequestedNotice({
          submissionId: p.submissionId,
          exerciseTitle: exercise.title,
          trackTitle: exercise.track.title,
        });
        const recipients = reviewers.filter((id) => id !== p.memberId);
        await this.inbox.deliver(eventId, recipients, notice);
        return;
      }
      case OutboxTypes.TrackPublished: {
        const p = payload as TrackPublishedPayload;
        const members = await this.users.activeIds();
        await this.inbox.deliver(eventId, members, trackPublishedNotice(p));
        return;
      }
      case OutboxTypes.ContentReportClosed: {
        const p = payload as ContentReportClosedPayload;
        await this.inbox.deliver(eventId, [p.reporterId], contentReportClosedNotice(p));
        return;
      }
      case OutboxTypes.MentorAssignment: {
        // One deliver per text; a retry skips rows already written (event id + user).
        for (const { userId, notice } of mentorAssignmentNotices(
          payload as MentorAssignmentPayload,
        )) {
          await this.inbox.deliver(eventId, [userId], notice);
        }
        return;
      }
      case OutboxTypes.StudyReminder: {
        const p = payload as StudyReminderPayload;
        await this.inbox.deliver(eventId, [p.userId], studyReminderNotice(p));
        return;
      }
      case OutboxTypes.QaReply: {
        const p = payload as QaReplyPayload;
        await this.inbox.deliver(eventId, [p.askerId], qaReplyNotice(p));
        return;
      }
      case OutboxTypes.PeerReview: {
        const p = payload as PeerReviewPayload;
        const exercise = await this.catalog.exercise(p.exerciseId);
        const notice = peerReviewNotice({
          exerciseId: p.exerciseId,
          submissionId: p.submissionId,
          exerciseTitle: exercise.title,
        });
        await this.inbox.deliver(eventId, [p.memberId], notice);
        return;
      }
      case OutboxTypes.MentorApplication: {
        const p = payload as MentorApplicationPayload;
        await this.inbox.deliver(eventId, [p.applicantId], mentorApplicationNotice(p));
        return;
      }
      case OutboxTypes.EmailDigest:
        await this.digest.send(payload as EmailDigestPayload);
        return;
      case OutboxTypes.LeaderboardWeek: {
        // Built when it was queued (WeeklyLeaderboardService); throws to retry.
        const p = payload as WeeklyPost;
        const { messageId } = await this.poster.post({
          content: p.content,
          embeds: p.embeds,
          mentionUserIds: p.mentionUserIds,
        });
        // Kept so an admin can edit the post later (learning-hub#83). The post is already
        // on Discord: a failure here must not make the outbox retry and post it twice.
        await this.weeklyLeaderboard.recordPosted(p.weekId, messageId).catch((err: unknown) => {
          this.logger.error({ err, week: p.weekId }, 'Weekly post sent, message id not saved');
        });
        return;
      }
      default:
        throw new Error(`Unknown outbox type ${type}`);
    }
  }
}
