import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import {
  CertificateEvents,
  type CertificateRevokedEvent,
} from '../certificates/certificates.events';
import {
  ContentEvents,
  type ContentPublishedEvent,
  type ContentVersionEvent,
} from '../content/content.events';
import { CohortEvents, type CohortChangedEvent } from '../learning/cohorts/cohort.events';
import {
  ContentReportEvents,
  type ContentReportIssueCreatedEvent,
  type ContentReportStatusChangedEvent,
} from '../content-reports/content-reports.events';
import {
  ClubDigestEvents,
  type ClubDigestEvent,
} from '../notifications/weekly-digest/club-digest.events';
import {
  LeaderboardPostEvents,
  type LeaderboardPostEvent,
} from '../notifications/weekly-leaderboard/weekly-leaderboard.events';
import {
  MentorshipEvents,
  type MenteeMentorChangedEvent,
  type TrackMentorEvent,
} from '../mentorship/mentorship.events';
import {
  PeerReviewEvents,
  type PeerReviewModeratedEvent,
  type PeerReviewReportedEvent,
} from '../peer-reviews/peer-reviews.events';
import {
  MentorPathEvents,
  type MentorApplicationDecidedEvent,
} from '../mentor-path/mentor-path.events';
import { ReportEvents, type ReportExportedEvent } from '../reports/reports.events';
import {
  QaEvents,
  type QaModeratedEvent,
  type QaReportedEvent,
  type QaReportsResolvedEvent,
} from '../qa/qa.events';
import {
  ReviewEvents,
  type ReviewCompletedEvent,
  type ReviewPraiseEvent,
} from '../reviews/reviews.events';
import { ShowcaseEvents, type ShowcaseEntryRemovedEvent } from '../showcase/showcase.events';
import {
  UserEvents,
  type DiscordLinkEvent,
  type RolesChangedEvent,
  type UserReactivatedEvent,
  type UserSuspendedEvent,
} from '../users/users.events';

/**
 * Writes audit_logs from domain events (SECURITY §11). Audit never calls other
 * modules; it only listens. Failures are logged and never break the request.
 */
@Injectable()
export class AuditListener {
  private readonly logger = new Logger(AuditListener.name);

  constructor(private readonly prisma: PrismaService) {}

  private async write(
    action: string,
    entityType: string,
    entityId: string,
    actorId: string | null,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: { action, entityType, entityId, actorId, metadata: metadata as object },
      });
    } catch (err) {
      this.logger.error({ err, action, entityId }, 'Failed to write audit log');
    }
  }

  @OnEvent(UserEvents.Registered)
  onRegistered(e: { userId: string; status: string; roles: string[]; reason?: string | null }) {
    return this.write('user.register', 'user', e.userId, null, {
      status: e.status,
      roles: e.roles,
      reason: e.reason ?? null,
    });
  }

  @OnEvent(UserEvents.Approved)
  onApproved(e: { actorId: string | null; userId: string; reason?: string }) {
    return this.write('user.approve', 'user', e.userId, e.actorId, {
      reason: e.reason ?? 'manual',
    });
  }

  /** Counts only: the list itself is personal data and stays out of the audit log. */
  @OnEvent(UserEvents.ApprovedEmailsChanged)
  onApprovedEmailsChanged(e: {
    actorId: string;
    mode: string;
    submitted: number;
    total: number;
    activated: number;
  }) {
    const { actorId, ...counts } = e;
    return this.write('approved_emails.update', 'approved_emails', 'list', actorId, counts);
  }

  @OnEvent(UserEvents.RolesChanged)
  onRolesChanged(e: RolesChangedEvent) {
    return this.write('role.set', 'user', e.userId, e.actorId, {
      roles: e.roles,
      previousRoles: e.previousRoles,
    });
  }

  @OnEvent(UserEvents.Suspended)
  onSuspended(e: UserSuspendedEvent) {
    return this.write('user.suspend', 'user', e.userId, e.actorId, {
      previousStatus: e.previousStatus,
    });
  }

  @OnEvent(UserEvents.Reactivated)
  onReactivated(e: UserReactivatedEvent) {
    return this.write('user.reactivate', 'user', e.userId, e.actorId);
  }

  /** The member themself links or unlinks Discord in /settings (learning-hub#76). */
  @OnEvent(UserEvents.DiscordLinked)
  onDiscordLinked(e: DiscordLinkEvent) {
    return this.write('user.discord_link', 'user', e.userId, e.userId, {
      discordUsername: e.discordUsername,
    });
  }

  /** An admin posted or edited the weekly leaderboard on Discord (learning-hub#83). */
  @OnEvent(LeaderboardPostEvents.Posted)
  onLeaderboardPosted(e: LeaderboardPostEvent) {
    return this.write('leaderboard.post', 'leaderboard_week', e.weekId, e.actorId, {
      members: e.members,
    });
  }

  @OnEvent(LeaderboardPostEvents.Updated)
  onLeaderboardUpdated(e: LeaderboardPostEvent) {
    return this.write('leaderboard.update', 'leaderboard_week', e.weekId, e.actorId, {
      members: e.members,
    });
  }

  /** An admin posted or edited the weekly club digest (learning-hub#137): counts only. */
  @OnEvent(ClubDigestEvents.Posted)
  onClubDigestPosted(e: ClubDigestEvent) {
    return this.write('club_digest.post', 'club_digest_week', e.weekId, e.actorId, {
      members: e.members,
      hidden: e.hidden,
    });
  }

  @OnEvent(ClubDigestEvents.Updated)
  onClubDigestUpdated(e: ClubDigestEvent) {
    return this.write('club_digest.update', 'club_digest_week', e.weekId, e.actorId, {
      members: e.members,
      hidden: e.hidden,
    });
  }

  /** Which table and filters, and how many rows: never the rows themselves. */
  @OnEvent(ReportEvents.Exported)
  onReportExported(e: ReportExportedEvent) {
    const { actorId, ...details } = e;
    return this.write('report.export', 'report', e.table, actorId, details);
  }

  /** Statuses and the track only: the report text stays in content_reports. */
  @OnEvent(ContentReportEvents.StatusChanged)
  onContentReportStatusChanged(e: ContentReportStatusChangedEvent) {
    return this.write('content_report.status', 'content_report', e.reportId, e.actorId, {
      trackSlug: e.trackSlug,
      from: e.from,
      to: e.to,
    });
  }

  @OnEvent(MentorshipEvents.TrackMentorAssigned)
  onTrackMentorAssigned(e: TrackMentorEvent) {
    return this.write('mentor.track_assign', 'track_mentor', e.assignmentId, e.actorId, {
      mentorId: e.mentorId,
      mentorLogin: e.mentorLogin,
      track: e.trackSlug,
      trainee: e.trainee ?? false,
      guideLogin: e.guideLogin ?? null,
    });
  }

  /** An admin ended "Mentor tập sự" on one track (#143). */
  @OnEvent(MentorshipEvents.TraineeEnded)
  onTraineeEnded(e: TrackMentorEvent) {
    return this.write('mentor.trainee_end', 'track_mentor', e.assignmentId, e.actorId, {
      mentorId: e.mentorId,
      mentorLogin: e.mentorLogin,
      track: e.trackSlug,
    });
  }

  /** An admin approved or rejected an application to mentor a track (#143). */
  @OnEvent(MentorPathEvents.ApplicationDecided)
  onMentorApplicationDecided(e: MentorApplicationDecidedEvent) {
    const action =
      e.outcome === 'approved' ? 'mentor_application.approve' : 'mentor_application.reject';
    return this.write(action, 'mentor_application', e.applicationId, e.actorId, {
      applicantId: e.applicantId,
      applicantLogin: e.applicantLogin,
      track: e.trackSlug,
      trainee: e.trainee,
      guideLogin: e.guide?.login ?? null,
      note: e.note,
    });
  }

  @OnEvent(MentorshipEvents.MenteeMentorChanged)
  onMenteeMentorChanged(e: MenteeMentorChangedEvent) {
    const action = e.mentorId ? 'mentor.assign' : 'mentor.unassign';
    return this.write(action, 'mentor_assignment', e.assignmentId, e.actorId, {
      menteeId: e.menteeId,
      menteeLogin: e.menteeLogin,
      track: e.trackSlug,
      mentorLogin: e.mentorLogin,
      previousMentorLogin: e.previousMentorLogin,
    });
  }

  @OnEvent(MentorshipEvents.TrackMentorEnded)
  onTrackMentorEnded(e: TrackMentorEvent) {
    return this.write('mentor.track_end', 'track_mentor', e.assignmentId, e.actorId, {
      mentorId: e.mentorId,
      mentorLogin: e.mentorLogin,
      track: e.trackSlug,
    });
  }

  @OnEvent(CohortEvents.Created)
  onCohortCreated(e: CohortChangedEvent) {
    return this.writeCohort('cohort.create', e);
  }

  @OnEvent(CohortEvents.Updated)
  onCohortUpdated(e: CohortChangedEvent) {
    return this.writeCohort('cohort.update', e);
  }

  @OnEvent(CohortEvents.Deleted)
  onCohortDeleted(e: CohortChangedEvent) {
    return this.writeCohort('cohort.delete', e);
  }

  private writeCohort(action: string, e: CohortChangedEvent) {
    const { actorId, cohortId, ...details } = e;
    return this.write(action, 'cohort', cohortId, actorId, details);
  }

  @OnEvent(ContentReportEvents.IssueCreated)
  onContentReportIssueCreated(e: ContentReportIssueCreatedEvent) {
    return this.write('content_report.issue', 'content_report', e.reportId, e.actorId, {
      trackSlug: e.trackSlug,
      repo: e.repo,
      issueUrl: e.issueUrl,
    });
  }

  /** Ids and the track only: the post text stays in questions/answers (#139). */
  @OnEvent(QaEvents.Moderated)
  onQaModerated(e: QaModeratedEvent) {
    const action = e.hidden ? 'qa.hide' : 'qa.unhide';
    return this.write(action, `qa_${e.entity}`, e.entityId, e.actorId, {
      entity: e.entity,
      questionId: e.questionId,
      authorId: e.authorId,
      trackSlug: e.trackSlug,
    });
  }

  /** Who reported which post; the reason stays in qa_reports (member text). */
  @OnEvent(QaEvents.Reported)
  onQaReported(e: QaReportedEvent) {
    return this.write('qa.report', `qa_${e.post}`, e.postId, e.actorId, {
      entity: e.post,
      reportId: e.reportId,
      questionId: e.questionId,
      trackSlug: e.trackSlug,
      withReason: e.withReason,
    });
  }

  /**
   * The author reported a peer review (learning-hub#142). Ids only: the advice and the
   * reason stay in peer_reviews. Only admins read the audit log, so naming the adviser
   * here does not break anonymity.
   */
  @OnEvent(PeerReviewEvents.Reported)
  onPeerReviewReported(e: PeerReviewReportedEvent) {
    return this.write('peer_review.report', 'peer_review', e.peerReviewId, e.memberId, {
      submissionId: e.submissionId,
      reviewerId: e.reviewerId,
      withReason: e.withReason,
    });
  }

  @OnEvent(QaEvents.ReportsResolved)
  onQaReportsResolved(e: QaReportsResolvedEvent) {
    return this.write('qa.report_resolve', `qa_${e.post}`, e.postId, e.actorId, {
      entity: e.post,
      questionId: e.questionId,
      trackSlug: e.trackSlug,
      outcome: e.outcome,
      reports: e.reports,
    });
  }

  /** A mentor or admin hid a peer review, showed it again, or kept it (#142). */
  @OnEvent(PeerReviewEvents.Moderated)
  onPeerReviewModerated(e: PeerReviewModeratedEvent) {
    return this.write(`peer_review.${e.action}`, 'peer_review', e.peerReviewId, e.actorId, {
      submissionId: e.submissionId,
      memberId: e.memberId,
      reviewerId: e.reviewerId,
    });
  }

  @OnEvent(UserEvents.DiscordUnlinked)
  onDiscordUnlinked(e: DiscordLinkEvent) {
    return this.write('user.discord_unlink', 'user', e.userId, e.userId, {
      discordUsername: e.discordUsername,
    });
  }

  @OnEvent(ContentEvents.Synced)
  onContentSynced(e: ContentVersionEvent) {
    return this.write('content.sync', 'content_version', e.versionId, e.actorId, {
      commitSha: e.commitSha,
      status: e.status,
    });
  }

  @OnEvent(ContentEvents.Published)
  onContentPublished(e: ContentPublishedEvent) {
    return this.write('content.publish', 'content_version', e.versionId, e.actorId, {
      commitSha: e.commitSha,
      // the live version written again (learning-hub#167)
      ...(e.reapplied && { reapplied: true }),
    });
  }

  @OnEvent(ContentEvents.Rejected)
  onContentRejected(e: ContentVersionEvent) {
    return this.write('content.reject', 'content_version', e.versionId, e.actorId, {
      commitSha: e.commitSha,
    });
  }

  @OnEvent(ReviewEvents.Completed)
  onReviewCompleted(e: ReviewCompletedEvent) {
    return this.write('review.complete', 'review', e.reviewId, e.reviewerId, {
      submissionId: e.submissionId,
      memberId: e.memberId,
      outcome: e.outcome,
    });
  }

  /** "Khen bài này" on or off (learning-hub#156); the actor is the reviewer or an admin. */
  @OnEvent(ReviewEvents.PraiseChanged)
  onReviewPraiseChanged(e: ReviewPraiseEvent) {
    return this.write(
      e.praised ? 'review.praise' : 'review.unpraise',
      'review',
      e.reviewId,
      e.actorId,
      {
        submissionId: e.submissionId,
        memberId: e.memberId,
        reviewerId: e.reviewerId,
      },
    );
  }

  /** The reason is kept: admins need it later, and it names no personal data. */
  @OnEvent(CertificateEvents.Revoked)
  onCertificateRevoked(e: CertificateRevokedEvent) {
    return this.write('certificate.revoke', 'certificate', e.certificateId, e.actorId, {
      userId: e.userId,
      trackSlug: e.trackSlug,
      reason: e.reason,
    });
  }

  /** An admin took down a member's showcase entry (learning-hub#140); the text is gone with it. */
  @OnEvent(ShowcaseEvents.EntryRemovedByAdmin)
  onShowcaseEntryRemoved(e: ShowcaseEntryRemovedEvent) {
    return this.write('showcase.remove', 'showcase_entry', e.entryId, e.actorId, {
      ownerId: e.ownerId,
      ownerLogin: e.ownerLogin,
      track: e.trackSlug,
    });
  }
}
