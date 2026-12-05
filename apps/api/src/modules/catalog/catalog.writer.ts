import { Injectable } from '@nestjs/common';
import { exerciseIndex, type ContentTree, type DownloadBundle } from '@hub/content';
import { Prisma } from '@prisma/client';
import { downloadBlobRows, lessonRowData, trackRowData, trackSnapshotHash } from './catalog-rows';
import type { CatalogChanges, DbSnapshot } from './catalog.types';

type Tx = Prisma.TransactionClient;

/**
 * The only code that writes catalog tables (BACKEND-DESIGN §2: content → CatalogWriter).
 * Always called inside the publish transaction.
 */
@Injectable()
export class CatalogWriter {
  async snapshot(tx: Tx): Promise<DbSnapshot> {
    const pick = {
      id: true,
      slug: true,
      status: true,
      contentHash: true,
      sourcePath: true,
    } as const;
    const [tracks, modules, lessons, exercises] = await Promise.all([
      tx.track.findMany({ select: { ...pick, outcomes: true, maintainers: true } }),
      tx.module.findMany({ select: { ...pick, trackId: true } }),
      tx.lesson.findMany({ select: { ...pick, moduleId: true } }),
      tx.exercise.findMany({ select: { ...pick, moduleId: true } }),
    ]);
    return {
      // a track stored before outcomes or maintainers were kept counts as changed (#167, #337)
      track: tracks.map(({ outcomes, maintainers, ...r }) => ({
        ...r,
        contentHash: trackSnapshotHash({ contentHash: r.contentHash, outcomes, maintainers }),
        parentId: null,
      })),
      module: modules.map(({ trackId, ...r }) => ({ ...r, parentId: trackId })),
      lesson: lessons.map(({ moduleId, ...r }) => ({ ...r, parentId: moduleId })),
      exercise: exercises.map(({ moduleId, ...r }) => ({ ...r, parentId: moduleId })),
    };
  }

  async apply(tx: Tx, tree: ContentTree, plan: CatalogChanges, versionId: string): Promise<void> {
    const v = { contentVersionId: versionId };

    // 1. Archive what disappeared (children first). Never hard-delete: members may have submissions.
    await tx.exercise.updateMany({
      where: { id: { in: plan.archive.exercise } },
      data: { status: 'archived' },
    });
    await tx.lesson.updateMany({
      where: { id: { in: plan.archive.lesson } },
      data: { status: 'archived' },
    });
    await tx.module.updateMany({
      where: { id: { in: plan.archive.module } },
      data: { status: 'archived' },
    });
    await tx.track.updateMany({
      where: { id: { in: plan.archive.track } },
      data: { status: 'archived' },
    });

    // 1b. Rows whose parent + slug another item takes over get a temporary slug first; step 2
    // gives them their real one (learning-hub#309). A uid never collides, so neither does this.
    const parked = (id: string) => ({ where: { id }, data: { slug: `~parked-${id}` } });
    for (const id of plan.park.track) await tx.track.update(parked(id));
    for (const id of plan.park.module) await tx.module.update(parked(id));
    for (const id of plan.park.lesson) await tx.lesson.update(parked(id));
    for (const id of plan.park.exercise) await tx.exercise.update(parked(id));

    // 2. Upsert new/changed items, parents before children.
    for (const t of tree.tracks) {
      if (plan.upsert.track.has(t.uid)) {
        const data = { ...trackRowData(t), ...v };
        await tx.track.upsert({
          where: { id: t.uid },
          create: { id: t.uid, ...data },
          update: data,
        });
        await this.replaceDownloadBlobs(tx, t.uid, t.downloads ?? []);
      }
      for (const m of t.modules) {
        if (plan.upsert.module.has(m.uid)) {
          const data = {
            trackId: t.uid,
            slug: m.slug,
            title: m.title,
            summary: m.summary,
            position: m.position,
            status: 'active',
            sourcePath: m.sourcePath,
            contentHash: m.hash,
            ...v,
          };
          await tx.module.upsert({
            where: { id: m.uid },
            create: { id: m.uid, ...data },
            update: data,
          });
        }
        for (const l of m.lessons) {
          if (!plan.upsert.lesson.has(l.uid)) continue;
          const data = { moduleId: m.uid, ...lessonRowData(l), ...v };
          await tx.lesson.upsert({
            where: { id: l.uid },
            create: { id: l.uid, ...data },
            update: data,
          });
        }
        const lessonIds = new Map(m.lessons.map((l) => [l.slug, l.uid]));
        for (const e of m.exercises) {
          if (!plan.upsert.exercise.has(e.uid)) continue;
          const data = {
            moduleId: m.uid,
            lessonId: e.lessonSlug ? (lessonIds.get(e.lessonSlug) ?? null) : null,
            slug: e.slug,
            title: e.title,
            type: e.type,
            difficulty: e.difficulty,
            statementMd: e.statementMd,
            spec: e.spec as Prisma.InputJsonValue,
            hints: e.hints as unknown as Prisma.InputJsonValue,
            approaches: e.approaches as unknown as Prisma.InputJsonValue,
            solutionMd: e.solutionMd,
            mentorNotesMd: e.mentorNotesMd,
            requiresReview: e.requiresReview,
            capstone: e.capstone,
            position: e.position,
            status: 'active',
            sourcePath: e.sourcePath,
            contentHash: e.hash,
            ...v,
          };
          await tx.exercise.upsert({
            where: { id: e.uid },
            create: { id: e.uid, ...data },
            update: data,
          });
        }
      }
    }

    // 3. Prerequisites mirror the tree exactly for every exercise that is in it.
    const index = exerciseIndex(tree);
    const exerciseIds = [...index.values()].map((e) => e.uid);
    await tx.exercisePrerequisite.deleteMany({ where: { exerciseId: { in: exerciseIds } } });
    const pairs = [...index.values()].flatMap((e) =>
      e.prerequisites.map((ref) => ({
        exerciseId: e.uid,
        requiredExerciseId: index.get(ref)!.uid,
      })),
    );
    if (pairs.length)
      await tx.exercisePrerequisite.createMany({ data: pairs, skipDuplicates: true });
  }

  /**
   * The bytes of a track's downloads (§3.1, learning-hub#170), replaced with the track row.
   * One row per sha256, so a file listed in two bundles is stored once.
   */
  private async replaceDownloadBlobs(tx: Tx, trackId: string, bundles: DownloadBundle[]) {
    await tx.trackDownloadBlob.deleteMany({ where: { trackId } });
    const data = downloadBlobRows(trackId, bundles);
    if (data.length) await tx.trackDownloadBlob.createMany({ data });
  }
}
