import { Injectable } from '@nestjs/common';
import type { Roadmap } from '@hub/content';
import type {
  Paginated,
  RoadmapView,
  TrackDocPage,
  TrackDocView,
  TrackGlossaryView,
  TrackListQuery,
  TrackSummary,
} from '@hub/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { DomainError } from '../../common/errors';
import { sourceFor, toTrackDetail, toTrackDoc, toTrackSummary } from './catalog-views';
import { toTrackGlossary } from './glossary-views';
import { toRoadmapView } from './roadmap-views';

/** Read side of published content (BACKEND-DESIGN §2 catalog). Writes come from `content`. */
@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listTracks(query: TrackListQuery): Promise<Paginated<TrackSummary>> {
    const where: Prisma.TrackWhereInput = {
      status: 'active',
      ...(query.level ? { level: query.level } : {}),
      ...(query.tag?.length ? { tags: { hasSome: query.tag } } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { summary: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, tracks] = await this.prisma.$transaction([
      this.prisma.track.count({ where }),
      this.prisma.track.findMany({
        where,
        orderBy: [{ position: 'asc' }, { title: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          modules: {
            where: { status: 'active' },
            select: {
              _count: {
                select: {
                  lessons: { where: { status: 'active' } },
                  exercises: { where: { status: 'active' } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      data: tracks.map(toTrackSummary),
      page: { page: query.page, pageSize: query.pageSize, total },
    };
  }

  /** Every tag used by an active track, sorted, for the catalog's tag filter. */
  async listTags(): Promise<string[]> {
    const tracks = await this.prisma.track.findMany({
      where: { status: 'active' },
      select: { tags: true },
    });
    return [...new Set(tracks.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b));
  }

  /**
   * "Bản đồ học" (learning-hub#187): the map of the published content version, filled from
   * the catalog. Empty when nothing is published or the live version predates the map.
   */
  async getRoadmap(): Promise<RoadmapView> {
    const [live, tracks] = await Promise.all([
      this.prisma.contentVersion.findFirst({
        where: { status: 'published' },
        select: { roadmap: true },
      }),
      this.prisma.track.findMany({
        select: {
          slug: true,
          title: true,
          summary: true,
          level: true,
          estHours: true,
          status: true,
          modules: {
            select: { slug: true, title: true, summary: true, position: true, status: true },
          },
        },
      }),
    ]);
    return toRoadmapView((live?.roadmap ?? null) as Roadmap | null, tracks);
  }

  async getTrack(slug: string) {
    const track = await this.prisma.track.findUnique({
      where: { slug },
      include: {
        modules: {
          where: { status: 'active' },
          orderBy: { position: 'asc' },
          include: {
            lessons: {
              where: { status: 'active' },
              orderBy: { position: 'asc' },
              select: {
                id: true,
                slug: true,
                title: true,
                summary: true,
                estMinutes: true,
                sourcePath: true,
              },
            },
            exercises: {
              where: { status: 'active' },
              orderBy: { position: 'asc' },
              select: {
                id: true,
                slug: true,
                title: true,
                type: true,
                difficulty: true,
                sourcePath: true,
              },
            },
          },
        },
        contentVersion: { select: { commitSha: true, sourceRepo: true, trackSources: true } },
      },
    });
    if (!track || track.status !== 'active') throw DomainError.notFound('Track');
    const [published, accounts] = await Promise.all([
      this.prisma.contentVersion.findFirst({
        where: { status: 'published' },
        select: { commitSha: true, sourceRepo: true, trackSources: true },
      }),
      // "Người đóng góp" (learning-hub#337): only the name and avatar of maintainers who
      // signed in. A login with no account yet is shown from track.yaml alone.
      track.maintainers.length === 0
        ? []
        : this.prisma.user.findMany({
            where: {
              OR: track.maintainers.map((login) => ({
                githubLogin: { equals: login, mode: 'insensitive' as const },
              })),
            },
            select: { githubLogin: true, displayName: true, avatarUrl: true },
          }),
    ]);
    return toTrackDetail(track, published, accounts);
  }

  /** "Cài đặt" or "Tài liệu thêm" of an active track; 404 when the track has no such page. */
  async getTrackDoc(slug: string, page: TrackDocPage): Promise<TrackDocView> {
    const track = await this.prisma.track.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        status: true,
        setupMd: true,
        resourcesMd: true,
        downloads: true,
        sourcePath: true,
        contentVersion: { select: { commitSha: true, sourceRepo: true, trackSources: true } },
      },
    });
    if (!track || track.status !== 'active') throw DomainError.notFound('Track');
    const published = await this.prisma.contentVersion.findFirst({
      where: { status: 'published' },
      select: { commitSha: true, sourceRepo: true, trackSources: true },
    });
    const doc = toTrackDoc(track, page, published);
    if (!doc) throw DomainError.notFound('Track page');
    return doc;
  }

  /** "Từ vựng" of an active track (§3.1c, learning-hub#106); 404 when it has no glossary. */
  async getTrackGlossary(slug: string): Promise<TrackGlossaryView> {
    const track = await this.prisma.track.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        status: true,
        glossary: true,
        sourcePath: true,
        contentVersion: { select: { commitSha: true, sourceRepo: true, trackSources: true } },
        modules: {
          where: { status: 'active' },
          orderBy: { position: 'asc' },
          select: {
            lessons: {
              where: { status: 'active' },
              orderBy: { position: 'asc' },
              select: { id: true, title: true, terms: true },
            },
          },
        },
      },
    });
    if (!track || track.status !== 'active') throw DomainError.notFound('Track');
    const published = await this.prisma.contentVersion.findFirst({
      where: { status: 'published' },
      select: { commitSha: true, sourceRepo: true, trackSources: true },
    });
    const glossary = toTrackGlossary(track, sourceFor(published ?? track.contentVersion, slug));
    if (!glossary) throw DomainError.notFound('Glossary');
    return glossary;
  }
}
