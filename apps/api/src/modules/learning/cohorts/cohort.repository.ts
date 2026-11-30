import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { COMPLETES_EXERCISE, NOT_STAFF } from '../../reports/learner-sql';
import type { ChapterCounts } from './cohort-rules';

/** "YYYY-MM-DD" of a `@db.Date` column (Prisma reads it as UTC midnight). */
export const toDay = (d: Date) => d.toISOString().slice(0, 10);
export const fromDay = (day: string) => new Date(`${day}T00:00:00Z`);

export interface CohortRow {
  id: string;
  code: string;
  title: string;
  trackId: string;
  startsOn: string;
  endsOn: string;
  milestones: {
    position: number;
    title: string;
    moduleId: string;
    moduleTitle: string;
    dueOn: string;
  }[];
}

const COHORT_SELECT = {
  id: true,
  code: true,
  title: true,
  trackId: true,
  startsOn: true,
  endsOn: true,
  milestones: {
    orderBy: { position: 'asc' },
    select: {
      position: true,
      title: true,
      moduleId: true,
      dueOn: true,
      module: { select: { title: true } },
    },
  },
} satisfies Prisma.CohortSelect;

type Selected = Prisma.CohortGetPayload<{ select: typeof COHORT_SELECT }>;

function toRow(c: Selected): CohortRow {
  return {
    id: c.id,
    code: c.code,
    title: c.title,
    trackId: c.trackId,
    startsOn: toDay(c.startsOn),
    endsOn: toDay(c.endsOn),
    milestones: c.milestones.map((m) => ({
      position: m.position,
      title: m.title,
      moduleId: m.moduleId,
      moduleTitle: m.module.title,
      dueOn: toDay(m.dueOn),
    })),
  };
}

/** Reads of `cohorts` and the progress numbers of a cohort page (learning-hub#134). */
@Injectable()
export class CohortRepository {
  constructor(private readonly prisma: PrismaService) {}

  async byCode(trackId: string, code: string): Promise<CohortRow | null> {
    const c = await this.prisma.cohort.findFirst({
      where: { trackId, code },
      select: COHORT_SELECT,
    });
    return c ? toRow(c) : null;
  }

  async byCodes(codes: string[]): Promise<CohortRow[]> {
    const rows = await this.prisma.cohort.findMany({
      where: { code: { in: codes } },
      select: COHORT_SELECT,
    });
    return rows.map(toRow);
  }

  async all(): Promise<(CohortRow & { track: { slug: string; title: string } })[]> {
    const rows = await this.prisma.cohort.findMany({
      orderBy: [{ startsOn: 'desc' }, { code: 'asc' }],
      select: { ...COHORT_SELECT, track: { select: { slug: true, title: true } } },
    });
    return rows.map((c) => ({ ...toRow(c), track: c.track }));
  }

  /** Enrollments (any status) per "trackId:code". */
  async memberCounts(): Promise<Map<string, number>> {
    const rows = await this.prisma.enrollment.groupBy({
      by: ['trackId', 'cohort'],
      where: { cohort: { not: null } },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [`${r.trackId}:${r.cohort}`, r._count._all]));
  }

  /** The cohort's learners: enrolled with this code, not dropped, not deleted, not staff. */
  async learners(trackId: string, code: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ user_id: string }[]>`
      SELECT e.user_id FROM enrollments e
        JOIN users u ON u.id = e.user_id AND u.deleted_at IS NULL
       WHERE e.track_id = ${trackId}::uuid AND e.cohort = ${code}
         AND e.status <> 'dropped' AND ${NOT_STAFF}`;
    return rows.map((r) => r.user_id);
  }

  /**
   * Per member and chapter: active items and how many the member completed. Counted in SQL
   * so a cohort of a few hundred members stays one small result.
   */
  async chapterCounts(
    moduleIds: string[],
    userIds: string[],
  ): Promise<Map<string, Map<string, ChapterCounts>>> {
    const result = new Map<string, Map<string, ChapterCounts>>();
    if (moduleIds.length === 0 || userIds.length === 0) return result;
    const modules = Prisma.join(moduleIds.map((id) => Prisma.sql`${id}::uuid`));
    const users = Prisma.join(userIds.map((id) => Prisma.sql`${id}::uuid`));
    const [totals, done] = await Promise.all([
      this.prisma.$queryRaw<{ module_id: string; exercises: number; lessons: number }[]>`
        SELECT m.id AS module_id,
               (SELECT COUNT(*)::int FROM exercises x WHERE x.module_id = m.id AND x.status = 'active') AS exercises,
               (SELECT COUNT(*)::int FROM lessons l WHERE l.module_id = m.id AND l.status = 'active') AS lessons
          FROM modules m WHERE m.id IN (${modules})`,
      this.prisma.$queryRaw<
        { user_id: string; module_id: string; exercises: number; lessons: number }[]
      >`
        SELECT user_id, module_id, SUM(ex)::int AS exercises, SUM(ls)::int AS lessons FROM (
          SELECT s.user_id, x.module_id, COUNT(DISTINCT x.id) AS ex, 0 AS ls
            FROM submissions s JOIN exercises x ON x.id = s.exercise_id
           WHERE x.module_id IN (${modules}) AND x.status = 'active'
             AND s.user_id IN (${users}) AND ${COMPLETES_EXERCISE}
           GROUP BY s.user_id, x.module_id
          UNION ALL
          SELECT lp.user_id, l.module_id, 0, COUNT(*)
            FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
           WHERE l.module_id IN (${modules}) AND l.status = 'active'
             AND lp.user_id IN (${users}) AND lp.status = 'completed'
           GROUP BY lp.user_id, l.module_id) t
         GROUP BY user_id, module_id`,
    ]);
    for (const userId of userIds) {
      const perModule = new Map<string, ChapterCounts>();
      for (const t of totals) {
        perModule.set(t.module_id, {
          exercises: { done: 0, total: t.exercises },
          lessons: { done: 0, total: t.lessons },
        });
      }
      result.set(userId, perModule);
    }
    for (const d of done) {
      const counts = result.get(d.user_id)?.get(d.module_id);
      if (!counts) continue;
      counts.exercises.done = d.exercises;
      counts.lessons.done = d.lessons;
    }
    return result;
  }
}
