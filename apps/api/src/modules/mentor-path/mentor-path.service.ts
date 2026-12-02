import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { AdminMentorApplication, MentorPathView, PersonRef } from '@hub/shared';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CompletedTracksReader } from '../learning/completed-tracks.reader';
import { MentorTracksReader } from '../mentorship/mentor-tracks.reader';
import { assertCanGuide } from '../mentorship/track-mentor-rules';
import { TrackMentorsService } from '../mentorship/track-mentors.service';
import { PeerReviewStatsReader } from '../peer-reviews/peer-review-stats.reader';
import { QaHelperReader } from '../qa/qa-helper.reader';
import { UsersService } from '../users/users.service';
import {
  ALREADY_DECIDED,
  applyRefusal,
  approveRefusal,
  buildMentorPathView,
  isEligible,
  mentorPathConditions,
  mentorPathState,
} from './mentor-path-rules';
import { MentorPathEvents, type MentorApplicationDecidedEvent } from './mentor-path.events';

/** What a decision needs from the application row. */
interface DecisionRow {
  id: string;
  userId: string;
  user: { githubLogin: string };
  track: { slug: string; title: string };
}

const PERSON = { id: true, githubLogin: true, displayName: true, avatarUrl: true } as const;
/** Pending applications on one admin page; more than this means the club should talk. */
const ADMIN_LIST_LIMIT = 100;

/**
 * "Đăng ký làm mentor" (learning-hub#143, table `mentor_applications`). A member sees their
 * progress and applies; an admin approves (mentor role + track, through UsersService and
 * TrackMentorsService so `role.set` and `mentor.track_assign` are audited as usual) or
 * rejects. Rules in mentor-path-rules.ts.
 */
@Injectable()
export class MentorPathService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
    private readonly completedTracks: CompletedTracksReader,
    private readonly qaHelpers: QaHelperReader,
    private readonly peerStats: PeerReviewStatsReader,
    private readonly mentorTracks: MentorTracksReader,
    private readonly trackMentors: TrackMentorsService,
    private readonly users: UsersService,
  ) {}

  /** The member's own card on /u/<login>: conditions, progress, one line per completed track. */
  async view(userId: string): Promise<MentorPathView> {
    const [completed, helpfulAnswers, helpfulPeerReviews, mentoring, applications] =
      await Promise.all([
        this.completedTracks.forUser(userId),
        this.qaHelpers.helpfulAnswers(userId),
        this.peerStats.helpfulGiven(userId),
        this.mentorTracks.activeFor(userId),
        this.prisma.mentorApplication.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: {
            trackId: true,
            status: true,
            createdAt: true,
            decidedAt: true,
            decisionNote: true,
          },
        }),
      ]);
    const completedAt = new Map(completed.map((c) => [c.trackId, c.completedAt]));
    const trackIds = [...new Set([...completedAt.keys(), ...mentoring.map((t) => t.id)])];
    const tracks =
      trackIds.length === 0
        ? []
        : await this.prisma.track.findMany({
            where: { id: { in: trackIds }, status: 'active' },
            orderBy: { position: 'asc' },
            select: { id: true, slug: true, title: true },
          });
    return buildMentorPathView({
      helpfulAnswers,
      helpfulPeerReviews,
      tracks: tracks.map((t) => ({ ...t, completedAt: completedAt.get(t.id) ?? null })),
      mentoringTrackIds: new Set(mentoring.map((t) => t.id)),
      applications,
    });
  }

  /** "Đăng ký làm mentor" for one track; refused unless the member is eligible right now. */
  async apply(userId: string, trackSlug: string, motivation: string | null): Promise<void> {
    const track = await this.prisma.track.findFirst({
      where: { slug: trackSlug, status: 'active' },
      select: { id: true },
    });
    if (!track) throw DomainError.notFound('Track');
    const [completed, helpfulAnswers, helpfulPeerReviews, mentorRows, pending] = await Promise.all([
      this.completedTracks.forUser(userId),
      this.qaHelpers.helpfulAnswers(userId),
      this.peerStats.helpfulGiven(userId),
      this.prisma.trackMentor.count({
        where: { trackId: track.id, mentorId: userId, endedAt: null },
      }),
      this.prisma.mentorApplication.count({
        where: { trackId: track.id, userId, status: 'pending' },
      }),
    ]);
    const conditions = mentorPathConditions({
      trackCompleted: completed.some((c) => c.trackId === track.id),
      helpfulAnswers,
      helpfulPeerReviews,
    });
    const state = mentorPathState({
      eligible: isEligible(conditions),
      isTrackMentor: mentorRows > 0,
      hasPending: pending > 0,
    });
    const refusal = applyRefusal(state);
    if (refusal) throw DomainError.conflict(refusal);

    try {
      await this.prisma.mentorApplication.create({
        data: { id: newId(), userId, trackId: track.id, motivation },
      });
    } catch (err) {
      // mentor_applications_one_pending_uq: a double click or a second tab.
      if (isUniqueViolation(err)) throw DomainError.conflict(applyRefusal('pending') as string);
      throw err;
    }
  }

  /** Pending applications, oldest first, with the applicant's numbers and the track's mentors. */
  async pendingForAdmin(): Promise<AdminMentorApplication[]> {
    const rows = await this.prisma.mentorApplication.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        motivation: true,
        createdAt: true,
        user: { select: PERSON },
        track: { select: { slug: true, title: true } },
      },
    });
    const guidesBySlug = new Map<string, Promise<PersonRef[]>>();
    return Promise.all(
      rows.map(async (row) => {
        if (!guidesBySlug.has(row.track.slug)) {
          guidesBySlug.set(row.track.slug, this.trackMentors.forTrack(row.track.slug));
        }
        const [helpfulAnswers, helpfulPeerReviews, guides] = await Promise.all([
          this.qaHelpers.helpfulAnswers(row.user.id),
          this.peerStats.helpfulGiven(row.user.id),
          guidesBySlug.get(row.track.slug) as Promise<PersonRef[]>,
        ]);
        return {
          id: row.id,
          applicant: row.user,
          track: row.track,
          motivation: row.motivation,
          createdAt: row.createdAt.toISOString(),
          helpfulAnswers,
          helpfulPeerReviews,
          guides: guides.filter((g) => g.id !== row.user.id),
        };
      }),
    );
  }

  /**
   * Approve: the application is claimed first with a conditional update, so of two admins
   * clicking at once only one goes on (the other gets 409). Then the mentor role is added
   * if missing and the track is assigned. If that fails, the claim is undone so the admin
   * can fix the choice and try again; a role already added stays (it is audited).
   */
  async approve(
    actorId: string,
    applicationId: string,
    input: { trainee: boolean; guideMentorId: string | null },
  ): Promise<void> {
    const app = await this.loadForDecision(applicationId);
    const isTrackMentor =
      (await this.prisma.trackMentor.count({
        where: { trackId: app.trackId, mentorId: app.userId, endedAt: null },
      })) > 0;
    const refusal = approveRefusal({
      status: app.status,
      trackActive: app.track.status === 'active',
      applicantActive: app.user.status === 'active' && !app.user.deletedAt,
      isTrackMentor,
    });
    if (refusal) throw DomainError.conflict(refusal);
    const guideMentorId = input.trainee ? input.guideMentorId : null;
    let guide: PersonRef | null = null;
    if (guideMentorId) {
      // Checked before the claim so a wrong pick changes nothing; assign checks again.
      const mentors = await this.trackMentors.forTrack(app.track.slug);
      guide = mentors.find((m) => m.id === guideMentorId) ?? null;
      assertCanGuide({ mentorId: app.userId, guideMentorId, guideInTrack: guide !== null });
    }

    const { count } = await this.prisma.mentorApplication.updateMany({
      where: { id: applicationId, status: 'pending' },
      data: { status: 'approved', decidedBy: actorId, decidedAt: this.clock.now() },
    });
    if (!count) throw DomainError.conflict(ALREADY_DECIDED);
    try {
      await this.users.addRole(actorId, app.userId, 'mentor');
      await this.trackMentors.assign(actorId, app.userId, app.track.slug, {
        trainee: input.trainee,
        guideMentorId,
      });
    } catch (err) {
      await this.prisma.mentorApplication.updateMany({
        where: { id: applicationId, status: 'approved' },
        data: { status: 'pending', decidedBy: null, decidedAt: null },
      });
      throw err;
    }
    this.emitDecided(actorId, app, {
      outcome: 'approved',
      trainee: input.trainee,
      guide: guide && { login: guide.githubLogin, name: guide.displayName },
      note: null,
    });
  }

  /** Reject with an optional note the applicant reads on their profile. They may apply again. */
  async reject(actorId: string, applicationId: string, note: string | null): Promise<void> {
    const app = await this.loadForDecision(applicationId);
    if (app.status !== 'pending') throw DomainError.conflict(ALREADY_DECIDED);
    const { count } = await this.prisma.mentorApplication.updateMany({
      where: { id: applicationId, status: 'pending' },
      data: {
        status: 'rejected',
        decidedBy: actorId,
        decidedAt: this.clock.now(),
        decisionNote: note,
      },
    });
    if (!count) throw DomainError.conflict(ALREADY_DECIDED);
    this.emitDecided(actorId, app, { outcome: 'rejected', trainee: false, guide: null, note });
  }

  private async loadForDecision(applicationId: string) {
    const app = await this.prisma.mentorApplication.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        status: true,
        userId: true,
        trackId: true,
        user: { select: { githubLogin: true, status: true, deletedAt: true } },
        track: { select: { slug: true, title: true, status: true } },
      },
    });
    if (!app) throw DomainError.notFound('Mentor application');
    return app;
  }

  private emitDecided(
    actorId: string,
    app: DecisionRow,
    decision: Pick<MentorApplicationDecidedEvent, 'outcome' | 'trainee' | 'guide' | 'note'>,
  ): void {
    const event: MentorApplicationDecidedEvent = {
      actorId,
      applicationId: app.id,
      applicantId: app.userId,
      applicantLogin: app.user.githubLogin,
      trackSlug: app.track.slug,
      trackTitle: app.track.title,
      ...decision,
    };
    this.events.emit(MentorPathEvents.ApplicationDecided, event);
  }
}
