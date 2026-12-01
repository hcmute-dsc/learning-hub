import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

/** Something an opted-in member finished in the week: a chapter (module) or a track. */
export interface FinishedItem {
  userId: string;
  displayName: string;
  title: string;
  finishedAt: Date;
}

/** Raw facts of one week for the club digest (learning-hub#137). */
export interface ClubWeekFacts {
  /** opted-in members only (ADR-08) */
  chapters: FinishedItem[];
  /** opted-in members only (ADR-08) */
  tracks: FinishedItem[];
  /** exercises completed for the first time in the week, per active track (every member, counts only) */
  trackActivity: { slug: string; title: string; completions: number; members: number }[];
  /** finished reviews in the week, per mentor (staff: naming them is fine) */
  reviewers: { displayName: string; count: number }[];
  /** approved reviews in the week with rubric scores, of opted-in members (ADR-08) */
  approvedReviews: ApprovedReview[];
}

/** An approved review of an opted-in member's work; club-digest.ts decides if it is praise. */
export interface ApprovedReview {
  userId: string;
  displayName: string;
  exercise: string;
  mentor: string;
  reviewedAt: Date;
  /** reviews.rubric_scores as stored: [{ criterion, weight, score }] */
  rubricScores: unknown;
}

/**
 * "Completed" is the rule of exercise-state.ts and leaderboard.repository.ts: approved,
 * or passed when no review is needed; the moment is the approving review's time when
 * there is one, else the submission's last update. First completion only.
 */
const firstCompletions = (userFilter: Prisma.Sql) => Prisma.sql`
  SELECT s.user_id, s.exercise_id, MIN(COALESCE(r.approved_at, s.updated_at)) AS done_at
    FROM submissions s
    JOIN exercises e ON e.id = s.exercise_id
    JOIN users u ON u.id = s.user_id
    LEFT JOIN LATERAL (
          SELECT MIN(rv.submitted_at) AS approved_at
            FROM reviews rv
           WHERE rv.submission_id = s.id AND rv.status = 'approved') r ON true
   WHERE u.status = 'active' AND u.deleted_at IS NULL ${userFilter}
     AND (s.status = 'approved' OR (s.status = 'passed' AND NOT e.requires_review))
   GROUP BY s.user_id, s.exercise_id`;

/**
 * Reads for the weekly club digest. Like the leaderboard, nothing is stored: a member
 * who turns the opt-in off is gone from the next read.
 */
@Injectable()
export class ClubWeekReader {
  constructor(private readonly prisma: PrismaService) {}

  async factsBetween(from: Date, to: Date): Promise<ClubWeekFacts> {
    const [chapters, tracks, trackActivity, reviewers, approvedReviews] = await Promise.all([
      this.chaptersBetween(from, to),
      this.tracksBetween(from, to),
      this.trackActivityBetween(from, to),
      this.reviewersBetween(from, to),
      this.approvedReviewsBetween(from, to),
    ]);
    return { chapters, tracks, trackActivity, reviewers, approvedReviews };
  }

  /**
   * A chapter is finished when every active lesson and exercise in it is done; the
   * moment is the last of those. Same rule as progress.ts, over today's content.
   */
  private async chaptersBetween(from: Date, to: Date): Promise<FinishedItem[]> {
    const rows = await this.prisma.$queryRaw<RawFinished[]>`
      WITH ex_done AS (${firstCompletions(Prisma.sql`AND u.leaderboard_opt_in`)}),
      items AS (
        SELECT l.module_id, 'lesson' AS kind, l.id AS item_id FROM lessons l WHERE l.status = 'active'
        UNION ALL
        SELECT e.module_id, 'exercise', e.id FROM exercises e WHERE e.status = 'active'),
      totals AS (SELECT module_id, COUNT(*) AS total FROM items GROUP BY module_id),
      done AS (
        SELECT lp.user_id, i.module_id, lp.completed_at AS done_at
          FROM lesson_progress lp
          JOIN items i ON i.kind = 'lesson' AND i.item_id = lp.lesson_id
          JOIN users u ON u.id = lp.user_id
         WHERE lp.status = 'completed' AND lp.completed_at IS NOT NULL
           AND u.leaderboard_opt_in AND u.status = 'active' AND u.deleted_at IS NULL
        UNION ALL
        SELECT d.user_id, i.module_id, d.done_at
          FROM ex_done d
          JOIN items i ON i.kind = 'exercise' AND i.item_id = d.exercise_id),
      finished AS (
        SELECT d.user_id, d.module_id, MAX(d.done_at) AS finished_at
          FROM done d
          JOIN totals t ON t.module_id = d.module_id
         GROUP BY d.user_id, d.module_id, t.total
        HAVING COUNT(*) = t.total)
      SELECT u.id AS user_id, u.display_name, m.title, f.finished_at
        FROM finished f
        JOIN users u ON u.id = f.user_id
        JOIN modules m ON m.id = f.module_id AND m.status = 'active'
        JOIN tracks t ON t.id = m.track_id AND t.status = 'active'
       WHERE f.finished_at >= ${from} AND f.finished_at < ${to}
       ORDER BY f.finished_at`;
    return rows.map(toFinished);
  }

  private async tracksBetween(from: Date, to: Date): Promise<FinishedItem[]> {
    const rows = await this.prisma.$queryRaw<RawFinished[]>`
      SELECT u.id AS user_id, u.display_name, t.title, en.completed_at AS finished_at
        FROM enrollments en
        JOIN users u ON u.id = en.user_id
        JOIN tracks t ON t.id = en.track_id AND t.status = 'active'
       WHERE en.completed_at >= ${from} AND en.completed_at < ${to}
         AND u.leaderboard_opt_in AND u.status = 'active' AND u.deleted_at IS NULL
       ORDER BY en.completed_at`;
    return rows.map(toFinished);
  }

  private async trackActivityBetween(
    from: Date,
    to: Date,
  ): Promise<ClubWeekFacts['trackActivity']> {
    const rows = await this.prisma.$queryRaw<
      { slug: string; title: string; completions: bigint; members: bigint }[]
    >`
      WITH firsts AS (${firstCompletions(Prisma.empty)})
      SELECT t.slug, t.title, COUNT(*) AS completions, COUNT(DISTINCT f.user_id) AS members
        FROM firsts f
        JOIN exercises e ON e.id = f.exercise_id
        JOIN modules m ON m.id = e.module_id
        JOIN tracks t ON t.id = m.track_id AND t.status = 'active'
       WHERE f.done_at >= ${from} AND f.done_at < ${to}
       GROUP BY t.id`;
    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      completions: Number(r.completions),
      members: Number(r.members),
    }));
  }

  private async reviewersBetween(from: Date, to: Date): Promise<ClubWeekFacts['reviewers']> {
    const rows = await this.prisma.$queryRaw<{ display_name: string; count: bigint }[]>`
      SELECT u.display_name, COUNT(*) AS count
        FROM reviews r
        JOIN users u ON u.id = r.reviewer_id
       WHERE r.status IN ('approved', 'changes_requested')
         AND r.submitted_at >= ${from} AND r.submitted_at < ${to}
       GROUP BY u.id`;
    return rows.map((r) => ({ displayName: r.display_name, count: Number(r.count) }));
  }

  /** Only reviews with rubric scores: without a score there is no praise to read. */
  private async approvedReviewsBetween(from: Date, to: Date): Promise<ApprovedReview[]> {
    const rows = await this.prisma.$queryRaw<
      {
        user_id: string;
        display_name: string;
        exercise: string;
        mentor: string;
        reviewed_at: Date;
        rubric_scores: unknown;
      }[]
    >`
      SELECT u.id AS user_id, u.display_name, e.title AS exercise, m.display_name AS mentor,
             r.submitted_at AS reviewed_at, r.rubric_scores
        FROM reviews r
        JOIN submissions s ON s.id = r.submission_id
        JOIN users u ON u.id = s.user_id
        JOIN users m ON m.id = r.reviewer_id
        JOIN exercises e ON e.id = s.exercise_id AND e.status = 'active'
        JOIN modules mo ON mo.id = e.module_id AND mo.status = 'active'
        JOIN tracks t ON t.id = mo.track_id AND t.status = 'active'
       WHERE r.status = 'approved' AND r.rubric_scores IS NOT NULL
         AND r.submitted_at >= ${from} AND r.submitted_at < ${to}
         AND u.leaderboard_opt_in AND u.status = 'active' AND u.deleted_at IS NULL
       ORDER BY r.submitted_at`;
    return rows.map((r) => ({
      userId: r.user_id,
      displayName: r.display_name,
      exercise: r.exercise,
      mentor: r.mentor,
      reviewedAt: r.reviewed_at,
      rubricScores: r.rubric_scores,
    }));
  }
}

interface RawFinished {
  user_id: string;
  display_name: string;
  title: string;
  finished_at: Date;
}

function toFinished(r: RawFinished): FinishedItem {
  return {
    userId: r.user_id,
    displayName: r.display_name,
    title: r.title,
    finishedAt: r.finished_at,
  };
}
