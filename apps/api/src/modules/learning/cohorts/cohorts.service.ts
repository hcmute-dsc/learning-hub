import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  AdminCohortsView,
  CohortChip,
  CohortInvite,
  CohortPage,
  CreateCohortInput,
  UpdateCohortInput,
} from '@hub/shared';
import type { AuthUser } from '../../../common/auth.decorators';
import { DomainError } from '../../../common/errors';
import { Clock } from '../../../infrastructure/clock';
import { newId } from '../../../infrastructure/ids';
import { isUniqueViolation } from '../../../infrastructure/prisma/errors';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { vietnamDay } from '../../reports/period';
import { CohortEvents, type CohortChangedEvent } from './cohort.events';
import { CohortRepository, fromDay, type CohortRow } from './cohort.repository';
import {
  assertValidCohort,
  chapterDone,
  cohortStanding,
  cohortWeek,
  nextMilestone,
  percentOf,
} from './cohort-rules';

/**
 * Đợt học (learning-hub#134): admins manage cohorts on /admin/cohorts; members see their
 * cohort's milestones and progress. Joining goes through EnrollmentService.enroll, which
 * checks the code (enrollments.cohort stores it).
 */
@Injectable()
export class CohortsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cohorts: CohortRepository,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  private today(): string {
    return vietnamDay(this.clock.now());
  }

  async adminView(): Promise<AdminCohortsView> {
    const [rows, counts, tracks] = await Promise.all([
      this.cohorts.all(),
      this.cohorts.memberCounts(),
      this.prisma.track.findMany({
        where: { status: 'active' },
        orderBy: { position: 'asc' },
        select: {
          slug: true,
          title: true,
          modules: {
            where: { status: 'active' },
            orderBy: { position: 'asc' },
            select: { id: true, title: true },
          },
        },
      }),
    ]);
    return {
      cohorts: rows.map(({ id, code, title, track, startsOn, endsOn, milestones, trackId }) => ({
        id,
        code,
        title,
        track,
        startsOn,
        endsOn,
        members: counts.get(`${trackId}:${code}`) ?? 0,
        milestones,
      })),
      tracks,
    };
  }

  async create(actorId: string, input: CreateCohortInput): Promise<void> {
    const track = await this.activeTrack(input.trackSlug);
    assertValidCohort(input, track.moduleIds);
    const id = newId();
    try {
      await this.prisma.cohort.create({
        data: {
          id,
          trackId: track.id,
          code: input.code,
          title: input.title,
          startsOn: fromDay(input.startsOn),
          endsOn: fromDay(input.endsOn),
          createdBy: actorId,
          milestones: { create: this.milestoneRows(input) },
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw DomainError.conflict('Mã đợt này đã có, chọn mã khác.');
      throw err;
    }
    this.emit(CohortEvents.Created, actorId, id, input.code, input.trackSlug, input);
  }

  /** Title, dates and milestones; the milestones are replaced as a whole. */
  async update(actorId: string, id: string, input: UpdateCohortInput): Promise<void> {
    const cohort = await this.prisma.cohort.findUnique({
      where: { id },
      select: { code: true, track: { select: { slug: true } } },
    });
    if (!cohort) throw DomainError.notFound('Cohort');
    const track = await this.activeTrack(cohort.track.slug);
    assertValidCohort(input, track.moduleIds);
    await this.prisma.$transaction([
      this.prisma.cohortMilestone.deleteMany({ where: { cohortId: id } }),
      this.prisma.cohort.update({
        where: { id },
        data: {
          title: input.title,
          startsOn: fromDay(input.startsOn),
          endsOn: fromDay(input.endsOn),
          milestones: { create: this.milestoneRows(input) },
        },
      }),
    ]);
    this.emit(CohortEvents.Updated, actorId, id, cohort.code, cohort.track.slug, input);
  }

  /** Only a cohort nobody joined: deleting would leave members with a code that means nothing. */
  async remove(actorId: string, id: string): Promise<void> {
    const cohort = await this.prisma.cohort.findUnique({
      where: { id },
      select: {
        code: true,
        title: true,
        trackId: true,
        startsOn: true,
        endsOn: true,
        track: { select: { slug: true } },
        _count: { select: { milestones: true } },
      },
    });
    if (!cohort) throw DomainError.notFound('Cohort');
    const joined = await this.prisma.enrollment.count({
      where: { trackId: cohort.trackId, cohort: cohort.code },
    });
    if (joined > 0) throw DomainError.conflict('Đã có người tham gia đợt này, không xoá được.');
    await this.prisma.cohort.delete({ where: { id } });
    this.events.emit(CohortEvents.Deleted, {
      actorId,
      cohortId: id,
      code: cohort.code,
      trackSlug: cohort.track.slug,
      title: cohort.title,
      startsOn: cohort.startsOn.toISOString().slice(0, 10),
      endsOn: cohort.endsOn.toISOString().slice(0, 10),
      milestones: cohort._count.milestones,
    } satisfies CohortChangedEvent);
  }

  /** The invitation banner: 404 for a code that is not a cohort of this track. */
  async invite(userId: string, slug: string, code: string): Promise<CohortInvite> {
    const track = await this.activeTrack(slug);
    const cohort = await this.cohorts.byCode(track.id, code);
    if (!cohort) throw DomainError.notFound('Cohort');
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_trackId: { userId, trackId: track.id } },
      select: { cohort: true, status: true },
    });
    return {
      code,
      title: cohort.title,
      startsOn: cohort.startsOn,
      endsOn: cohort.endsOn,
      joined: enrollment?.cohort === code && enrollment.status !== 'dropped',
      ended: cohort.endsOn < this.today(),
    };
  }

  /** Chips for the dashboard and the track page: one per enrolled track with a cohort. */
  async myChips(userId: string): Promise<CohortChip[]> {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId, status: { in: ['active', 'completed'] }, cohort: { not: null } },
      select: { trackId: true, cohort: true, track: { select: { slug: true } } },
    });
    const rows = await this.cohorts.byCodes(enrollments.map((e) => e.cohort!));
    const today = this.today();
    const chips: CohortChip[] = [];
    for (const e of enrollments) {
      const c = rows.find((r) => r.code === e.cohort && r.trackId === e.trackId);
      if (!c) continue;
      const next = nextMilestone(c.milestones, today);
      chips.push({
        trackSlug: e.track.slug,
        code: c.code,
        title: c.title,
        week: cohortWeek(c.startsOn, c.endsOn, today),
        next: next && { title: next.title, dueOn: next.dueOn },
      });
    }
    return chips;
  }

  /**
   * The cohort page: the viewer's own cohort, or `code` for mentors and admins. Numbers
   * only: nobody's name, so nobody behind is pointed at (issue #134).
   */
  async page(user: AuthUser, slug: string, code: string | undefined): Promise<CohortPage> {
    const track = await this.activeTrack(slug);
    const own = await this.prisma.enrollment.findUnique({
      where: { userId_trackId: { userId: user.id, trackId: track.id } },
      select: { cohort: true, status: true },
    });
    const ownCode = own && own.status !== 'dropped' ? own.cohort : null;
    const staff = user.roles.includes('admin') || user.roles.includes('mentor');
    const wanted = code ?? ownCode;
    if (!wanted) throw DomainError.notFound('Cohort');
    if (wanted !== ownCode && !staff) throw DomainError.forbidden();
    const cohort = await this.cohorts.byCode(track.id, wanted);
    if (!cohort) throw DomainError.notFound('Cohort');
    return this.toPage(cohort, track, wanted === ownCode ? user.id : null);
  }

  private async toPage(
    cohort: CohortRow,
    track: { slug: string; title: string; id: string },
    viewerId: string | null,
  ): Promise<CohortPage> {
    const today = this.today();
    const learners = await this.cohorts.learners(track.id, cohort.code);
    const people = viewerId && !learners.includes(viewerId) ? [...learners, viewerId] : learners;
    const counts = await this.cohorts.chapterCounts(
      cohort.milestones.map((m) => m.moduleId),
      people,
    );
    const reached = (userId: string, moduleId: string) => {
      const c = counts.get(userId)?.get(moduleId);
      return c ? chapterDone(c) : false;
    };
    const milestones = cohort.milestones.map((m) => ({
      ...m,
      reachedPercent: percentOf(
        learners.filter((id) => reached(id, m.moduleId)).length,
        learners.length,
      ),
      done: viewerId ? reached(viewerId, m.moduleId) : null,
    }));
    return {
      code: cohort.code,
      title: cohort.title,
      track: { slug: track.slug, title: track.title },
      startsOn: cohort.startsOn,
      endsOn: cohort.endsOn,
      week: cohortWeek(cohort.startsOn, cohort.endsOn, today),
      learners: learners.length,
      milestones,
      standing: viewerId
        ? cohortStanding(
            milestones.map((m) => ({ dueOn: m.dueOn, done: m.done === true })),
            today,
          )
        : null,
    };
  }

  private async activeTrack(slug: string) {
    const track = await this.prisma.track.findFirst({
      where: { slug, status: 'active' },
      select: {
        id: true,
        slug: true,
        title: true,
        modules: { where: { status: 'active' }, select: { id: true } },
      },
    });
    if (!track) throw DomainError.notFound('Track');
    return { ...track, moduleIds: new Set(track.modules.map((m) => m.id)) };
  }

  private milestoneRows(input: UpdateCohortInput) {
    return input.milestones.map((m, i) => ({
      id: newId(),
      position: i + 1,
      title: m.title,
      moduleId: m.moduleId,
      dueOn: fromDay(m.dueOn),
    }));
  }

  private emit(
    name: string,
    actorId: string,
    cohortId: string,
    code: string,
    trackSlug: string,
    input: UpdateCohortInput,
  ): void {
    const event: CohortChangedEvent = {
      actorId,
      cohortId,
      code,
      trackSlug,
      title: input.title,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      milestones: input.milestones.length,
    };
    this.events.emit(name, event);
  }
}
