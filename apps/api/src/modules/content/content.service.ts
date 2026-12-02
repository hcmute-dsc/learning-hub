import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { parseContent, type ContentIssue, type ContentTree } from '@hub/content';
import type { ContentVersionStatus, ContentVersionSummary, ContentVersionView } from '@hub/shared';
import type { ContentVersion, Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CatalogWriter } from '../catalog/catalog.writer';
import { UsersService } from '../users/users.service';
import {
  ContentEvents,
  type ContentPublishedEvent,
  type ContentVersionEvent,
} from './content.events';
import { planChanges, type ChangePlan } from './domain/plan';
import { publishedChanges } from './domain/published-changes';
import { publishMode } from './domain/publish-mode';
import { roadmapChanged } from './domain/roadmap-changed';
import {
  CONTENT_SOURCE,
  loadDownloadAssets,
  loadFileMap,
  toTrackSources,
  type ContentSource,
} from './ports/content-source';
import { loadSolutions, SOLUTION_SOURCE, type SolutionSource } from './ports/solution-source';

const SHA = /^[0-9a-f]{40}$/;
const MAX_STORED_ISSUES = 200;

export interface VersionView {
  id: string;
  sourceRepo: string;
  commitSha: string;
  status: string;
  summary: unknown;
  createdAt: Date;
  publishedAt: Date | null;
}

const view = (v: ContentVersion): VersionView => ({
  id: v.id,
  sourceRepo: v.sourceRepo,
  commitSha: v.commitSha,
  status: v.status,
  summary: v.summary,
  createdAt: v.createdAt,
  publishedAt: v.publishedAt,
});

/** The learning map of a tree as stored in content_versions.roadmap (§3.11, #187). */
const roadmapJson = (tree: ContentTree) =>
  (tree.roadmap ?? undefined) as unknown as Prisma.InputJsonValue | undefined;

const counts = (tree: ContentTree) =>
  tree.tracks.reduce(
    (c, t) => {
      c.tracks += 1;
      for (const m of t.modules) {
        c.modules += 1;
        c.lessons += m.lessons.length;
        c.exercises += m.exercises.length;
      }
      return c;
    },
    { tracks: 0, modules: 0, lessons: 0, exercises: 0 },
  );

const toValidationError = (message: string, issues: ContentIssue[]) =>
  new DomainError(
    'VALIDATION_FAILED',
    422,
    message,
    issues.slice(0, MAX_STORED_ISSUES).map((i) => ({ path: i.path, message: i.message })),
  );

/**
 * Content pipeline (USER-FLOWS §10):
 *   sync    → read source at a commit, validate, record a draft (or rejected) version + diff.
 *             Does NOT touch the catalog.
 *   publish → re-read the same commit, re-validate, apply the diff in ONE transaction.
 */
@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly writer: CatalogWriter,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
    private readonly users: UsersService,
    @Inject(CONTENT_SOURCE) private readonly source: ContentSource,
    @Optional() @Inject(SOLUTION_SOURCE) private readonly solutionSource: SolutionSource | null,
  ) {}

  /**
   * Content at `sha`, plus reference solutions from the private checker repo (§3.8) and the
   * files of each track's `downloads:` (§3.1, learning-hub#170).
   */
  private async readTree(sha: string) {
    const [{ files, assets }, solutions] = await Promise.all([
      this.readContentFiles(sha),
      loadSolutions(this.solutionSource ?? null),
    ]);
    return {
      ...parseContent(files, { solutions: solutions.files, assets }),
      solutionsFrom: solutions.from,
    };
  }

  private async readContentFiles(sha: string) {
    const paths = await this.source.listFiles(sha);
    const files = await loadFileMap(this.source, sha, undefined, paths);
    return { files, assets: await loadDownloadAssets(this.source, sha, files, paths) };
  }

  private async readAndPlan(sha: string, tx: Prisma.TransactionClient = this.prisma) {
    const { tree, issues, solutionsFrom } = await this.readTree(sha);
    let plan: ChangePlan | null = null;
    if (!issues.length) {
      plan = planChanges(tree, await this.writer.snapshot(tx));
      issues.push(...plan.conflicts);
    }
    return { tree, issues, plan, solutionsFrom };
  }

  /** Idempotent per (source repo, commit). Returns the version; `rejected` when invalid. */
  async sync(
    actorId: string | null,
    commitSha?: string,
  ): Promise<{ version: VersionView; created: boolean }> {
    const sha = commitSha ?? (await this.source.getHead()).sha;
    if (!SHA.test(sha))
      throw new DomainError('BAD_REQUEST', 400, 'commitSha must be 40 lowercase hex characters');

    const existing = await this.prisma.contentVersion.findUnique({
      where: { sourceRepo_commitSha: { sourceRepo: this.source.sourceRepo, commitSha: sha } },
    });
    if (existing) return { version: view(existing), created: false };

    const { tree, issues, plan, solutionsFrom } = await this.readAndPlan(sha);
    const status = issues.length ? 'rejected' : 'draft';
    const trackSources = await this.source.trackSources?.(sha);
    const live = await this.prisma.contentVersion.findFirst({
      where: { status: 'published' },
      select: { roadmap: true },
    });
    let version: ContentVersion;
    try {
      version = await this.prisma.contentVersion.create({
        data: {
          id: newId(),
          sourceRepo: this.source.sourceRepo,
          commitSha: sha,
          status,
          syncedBy: actorId,
          ...(trackSources && { trackSources: trackSources as unknown as Prisma.InputJsonValue }),
          roadmap: roadmapJson(tree),
          summary: {
            counts: counts(tree),
            diff: plan?.diff ?? null,
            roadmapChanged: plan ? roadmapChanged(tree.roadmap, live?.roadmap) : null,
            issueCount: issues.length,
            issues: issues.slice(0, MAX_STORED_ISSUES),
            solutionsFrom,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      // Reading the registry takes ~30 s, so a second sync of the same commit can pass the
      // check above while the first is still reading. The first one wins; return its
      // version, as if this request had come after it (learning-hub#297).
      if (!isUniqueViolation(err, 'commit_sha')) throw err;
      const winner = await this.prisma.contentVersion.findUnique({
        where: { sourceRepo_commitSha: { sourceRepo: this.source.sourceRepo, commitSha: sha } },
      });
      if (!winner) throw err;
      return { version: view(winner), created: false };
    }
    await this.events.emitAsync(ContentEvents.Synced, {
      actorId,
      versionId: version.id,
      commitSha: sha,
      status,
    } satisfies ContentVersionEvent);
    return { version: view(version), created: true };
  }

  /** `announce`: post on Discord even when lessons were only edited (learning-hub#300). */
  async publish(
    actorId: string | null,
    versionId: string,
    { announce = false }: { announce?: boolean } = {},
  ): Promise<VersionView> {
    const version = await this.prisma.contentVersion.findUnique({ where: { id: versionId } });
    if (!version) throw DomainError.notFound('Content version');
    // `superseded` = it was live before: publishing it again is a rollback to that commit.
    // `published` = it is live: writing it again fills catalog columns added since
    // (learning-hub#167). The diff is recomputed below against today's catalog, so both are safe.
    const mode = publishMode(version.status);
    if (!mode) {
      throw DomainError.conflict(
        `A ${version.status} version cannot be published; only a draft, the live version or an older one`,
      );
    }
    const reapplied = mode === 'reapply';
    if (version.sourceRepo !== this.source.sourceRepo) {
      throw DomainError.conflict(
        `This version came from ${version.sourceRepo}, but the configured source is ${this.source.sourceRepo}`,
      );
    }

    // Read outside the transaction (network), then plan + apply inside it.
    const { tree, issues, solutionsFrom } = await this.readTree(version.commitSha);
    if (issues.length) throw toValidationError('Content at this commit is no longer valid', issues);

    const { published, plan, previousCommitSha, previousTrackSources } =
      await this.prisma.$transaction(
        async (tx) => {
          const plan = planChanges(tree, await this.writer.snapshot(tx));
          if (plan.conflicts.length)
            throw toValidationError('Content conflicts with the catalog', plan.conflicts);

          const now = this.clock.now();
          const previous = await tx.contentVersion.findFirst({
            where: { status: 'published' },
            select: { commitSha: true, trackSources: true, roadmap: true },
          });
          await tx.contentVersion.updateMany({
            where: { status: 'published' },
            data: { status: 'superseded' },
          });
          await this.writer.apply(tx, tree, plan, version.id);
          const published = await tx.contentVersion.update({
            where: { id: version.id },
            data: reapplied
              ? {
                  // keep who published it and the diff of that publish; note the re-apply
                  status: 'published',
                  roadmap: roadmapJson(tree),
                  summary: {
                    ...(version.summary as object),
                    counts: counts(tree),
                    reappliedAt: now.toISOString(),
                    reappliedDiff: plan.diff,
                  } as unknown as Prisma.InputJsonValue,
                }
              : {
                  status: 'published',
                  publishedBy: actorId,
                  publishedAt: now,
                  roadmap: roadmapJson(tree),
                  summary: {
                    ...(version.summary as object),
                    counts: counts(tree),
                    diff: plan.diff,
                    roadmapChanged: roadmapChanged(tree.roadmap, previous?.roadmap),
                    solutionsFrom,
                    appliedAt: now.toISOString(),
                  } as unknown as Prisma.InputJsonValue,
                },
          });
          return {
            published,
            plan,
            previousCommitSha: previous?.commitSha ?? null,
            previousTrackSources: toTrackSources(previous?.trackSources),
          };
        },
        { timeout: 60_000, maxWait: 10_000 },
      );

    await this.events.emitAsync(ContentEvents.Published, {
      actorId,
      versionId: published.id,
      commitSha: published.commitSha,
      status: published.status,
      sourceRepo: published.sourceRepo,
      previousCommitSha,
      trackSources: toTrackSources(published.trackSources),
      previousTrackSources,
      changes: publishedChanges(tree, plan),
      reapplied,
      announce,
    } satisfies ContentPublishedEvent);
    return view(published);
  }

  async reject(actorId: string | null, versionId: string): Promise<VersionView> {
    const { count } = await this.prisma.contentVersion.updateMany({
      where: { id: versionId, status: 'draft' },
      data: { status: 'rejected' },
    });
    const version = await this.prisma.contentVersion.findUnique({ where: { id: versionId } });
    if (!version) throw DomainError.notFound('Content version');
    if (!count)
      throw DomainError.conflict(
        `Only a draft can be rejected (this version is ${version.status})`,
      );
    await this.events.emitAsync(ContentEvents.Rejected, {
      actorId,
      versionId,
      commitSha: version.commitSha,
      status: 'rejected',
    } satisfies ContentVersionEvent);
    return view(version);
  }

  async list(limit = 50): Promise<ContentVersionView[]> {
    const rows = await this.prisma.contentVersion.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return this.withActors(rows);
  }

  /** The live version and how many drafts wait for a decision (admin overview). */
  async overviewCounts(): Promise<{
    published: { id: string; commitSha: string; publishedAt: Date | null } | null;
    drafts: number;
  }> {
    const [published, drafts] = await Promise.all([
      this.prisma.contentVersion.findFirst({
        where: { status: 'published' },
        orderBy: { publishedAt: 'desc' },
        select: { id: true, commitSha: true, publishedAt: true },
      }),
      this.prisma.contentVersion.count({ where: { status: 'draft' } }),
    ]);
    return { published, drafts };
  }

  async get(versionId: string): Promise<ContentVersionView> {
    const v = await this.prisma.contentVersion.findUnique({ where: { id: versionId } });
    if (!v) throw DomainError.notFound('Content version');
    const [withActor] = await this.withActors([v]);
    return withActor;
  }

  /** Names of who synced/published, read through UsersService (users owns that table). */
  private async withActors(rows: ContentVersion[]): Promise<ContentVersionView[]> {
    const refs = await this.users.refsByIds(rows.flatMap((v) => [v.syncedBy, v.publishedBy]));
    return rows.map((v) => ({
      ...view(v),
      status: v.status as ContentVersionStatus,
      summary: (v.summary ?? {}) as ContentVersionSummary,
      createdAt: v.createdAt.toISOString(),
      publishedAt: v.publishedAt?.toISOString() ?? null,
      syncedBy: v.syncedBy ? (refs.get(v.syncedBy) ?? null) : null,
      publishedBy: v.publishedBy ? (refs.get(v.publishedBy) ?? null) : null,
    }));
  }
}
