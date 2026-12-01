import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  MyCapstoneShowcase,
  PublishShowcaseData,
  ShowcaseEntry,
  ShowcaseList,
  ShowcaseQuery,
} from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { newId } from '../../infrastructure/ids';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import {
  approvedRepoUrl,
  assertCanPublish,
  canRemoveEntry,
  showcaseEntryWhere,
  toShowcaseEntry,
  type ShowcaseRow,
} from './showcase-rules';
import { ShowcaseEvents, type ShowcaseEntryRemovedEvent } from './showcase.events';

/** Newest entries on /showcase; the track filter reaches older ones. */
const LIST_LIMIT = 200;

const ENTRY_SELECT = {
  id: true,
  userId: true,
  title: true,
  description: true,
  repoUrl: true,
  demoUrl: true,
  publishedAt: true,
  user: { select: { id: true, githubLogin: true, displayName: true, avatarUrl: true } },
  track: { select: { slug: true, title: true } },
  exercise: { select: { id: true, title: true } },
} as const;

/**
 * The showcase (learning-hub#140, table `showcase_entries`): members publish their approved
 * capstone project with a short description and an optional demo link, and take it down at
 * any time. Every signed-in member can browse it; an admin may take down any entry.
 */
@Injectable()
export class ShowcaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  async list(viewer: AuthUser, query: ShowcaseQuery): Promise<ShowcaseList> {
    const [tracks, cohorts, owner] = await Promise.all([
      this.prisma.track.findMany({
        where: { status: 'active' },
        orderBy: [{ position: 'asc' }, { title: 'asc' }],
        select: { slug: true, title: true },
      }),
      this.prisma.cohort.findMany({
        where: { track: { status: 'active' } },
        orderBy: [{ startsOn: 'desc' }, { code: 'asc' }],
        select: { code: true, title: true, track: { select: { slug: true } } },
      }),
      query.certificate ? this.certificateOwner(query.certificate) : undefined,
    ]);
    // A missing or revoked certificate links to nothing.
    const rows =
      owner === null
        ? []
        : await this.prisma.showcaseEntry.findMany({
            where: showcaseEntryWhere(
              query,
              tracks.map((t) => t.slug),
              owner,
            ),
            select: ENTRY_SELECT,
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            take: LIST_LIMIT,
          });
    return {
      filters: {
        track: query.track ?? null,
        cohort: query.cohort ?? null,
        member: query.member ?? null,
      },
      options: {
        tracks,
        cohorts: cohorts.map((c) => ({ code: c.code, title: c.title, trackSlug: c.track.slug })),
      },
      entries: rows.map((row: ShowcaseRow) => toShowcaseEntry(row, viewer)),
    };
  }

  /** The viewer's own capstone: whether it is approved yet, and their entry if published. */
  async mine(viewer: AuthUser, exerciseId: string): Promise<MyCapstoneShowcase> {
    await this.capstone(exerciseId);
    const [repoUrl, row] = await Promise.all([
      this.repoUrl(viewer.id, exerciseId),
      this.prisma.showcaseEntry.findUnique({
        where: { userId_exerciseId: { userId: viewer.id, exerciseId } },
        select: ENTRY_SELECT,
      }),
    ]);
    return { repoUrl, entry: row ? toShowcaseEntry(row, viewer) : null };
  }

  /** Publishes the viewer's approved capstone, or updates the entry they already have. */
  async publish(
    viewer: AuthUser,
    exerciseId: string,
    input: PublishShowcaseData,
  ): Promise<ShowcaseEntry> {
    const capstone = await this.capstone(exerciseId);
    const repoUrl = assertCanPublish(await this.repoUrl(viewer.id, exerciseId));
    const data = {
      title: input.title,
      description: input.description,
      demoUrl: input.demoUrl,
      repoUrl,
    };
    try {
      const row = await this.prisma.showcaseEntry.upsert({
        where: { userId_exerciseId: { userId: viewer.id, exerciseId } },
        create: { id: newId(), userId: viewer.id, exerciseId, trackId: capstone.trackId, ...data },
        update: data,
        select: ENTRY_SELECT,
      });
      return toShowcaseEntry(row, viewer);
    } catch (err) {
      // Two clicks at once: the other request created the row first.
      if (isUniqueViolation(err)) throw DomainError.conflict('Dự án vừa được đăng. Tải lại trang.');
      throw err;
    }
  }

  /** Takes an entry down: the owner at any time, or an admin (audited). */
  async remove(viewer: AuthUser, id: string): Promise<void> {
    const entry = await this.prisma.showcaseEntry.findUnique({
      where: { id },
      select: {
        userId: true,
        user: { select: { githubLogin: true } },
        track: { select: { slug: true } },
      },
    });
    if (!entry) throw DomainError.notFound('Showcase entry');
    if (!canRemoveEntry(viewer, entry.userId)) throw DomainError.forbidden();
    await this.prisma.showcaseEntry.deleteMany({ where: { id } });
    if (entry.userId !== viewer.id) {
      const event: ShowcaseEntryRemovedEvent = {
        actorId: viewer.id,
        entryId: id,
        ownerId: entry.userId,
        ownerLogin: entry.user.githubLogin,
        trackSlug: entry.track.slug,
      };
      await this.events.emitAsync(ShowcaseEvents.EntryRemovedByAdmin, event);
    }
  }

  /** An active capstone exercise of an active track; anything else is 404. */
  private async capstone(exerciseId: string): Promise<{ trackId: string }> {
    const exercise = await this.prisma.exercise.findFirst({
      where: {
        id: exerciseId,
        capstone: true,
        type: 'project',
        status: 'active',
        module: { status: 'active', track: { status: 'active' } },
      },
      select: { module: { select: { trackId: true } } },
    });
    if (!exercise) throw DomainError.notFound('Capstone');
    return { trackId: exercise.module.trackId };
  }

  /** The member and track of a valid certificate; null when missing or revoked. */
  private async certificateOwner(
    code: string,
  ): Promise<{ userId: string; trackId: string } | null> {
    return this.prisma.certificate.findFirst({
      where: { code, revokedAt: null },
      select: { userId: true, trackId: true },
    });
  }

  private async repoUrl(userId: string, exerciseId: string): Promise<string | null> {
    const submissions = await this.prisma.submission.findMany({
      where: { userId, exerciseId, status: 'approved' },
      orderBy: [{ submittedAt: 'desc' }, { attempt: 'desc' }],
      select: { status: true, sourceUrl: true },
    });
    return approvedRepoUrl(submissions);
  }
}
