import { z } from 'zod';
import { TRACK_SLUG_PATTERN } from './review';

/**
 * Đợt học (cohort, learning-hub#134, DATABASE §3.10b): a track run with dates and weekly
 * milestones. `enrollments.cohort` stores the cohort `code`; the invitation link is
 * /tracks/<slug>?cohort=<code>.
 */

export const COHORT_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const cohortCodeSchema = z.string().trim().max(40).regex(COHORT_CODE_PATTERN);
export const MAX_COHORT_MILESTONES = 30;

/** "YYYY-MM-DD", a Vietnam calendar day. */
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const cohortMilestoneInputSchema = z.object({
  moduleId: z.string().uuid(),
  title: z.string().trim().min(1).max(120),
  dueOn: daySchema,
});
export type CohortMilestoneInput = z.infer<typeof cohortMilestoneInputSchema>;

/** PUT /admin/cohorts/:id. The code and the track never change once members may have joined. */
export const updateCohortSchema = z.object({
  title: z.string().trim().min(1).max(80),
  startsOn: daySchema,
  endsOn: daySchema,
  /** in order: the first one is milestone 1 */
  milestones: z.array(cohortMilestoneInputSchema).max(MAX_COHORT_MILESTONES),
});
export type UpdateCohortInput = z.infer<typeof updateCohortSchema>;

/** POST /admin/cohorts */
export const createCohortSchema = updateCohortSchema.extend({
  trackSlug: z.string().max(80).regex(TRACK_SLUG_PATTERN),
  code: cohortCodeSchema,
});
export type CreateCohortInput = z.infer<typeof createCohortSchema>;

/** POST /tracks/:slug/cohort — joins the cohort, enrolling first when needed. */
export const joinCohortSchema = z.object({ code: cohortCodeSchema }).strict();

/** GET /tracks/:slug/cohort?code= (mentors and admins may open any cohort of the track) */
export const cohortQuerySchema = z.object({ code: cohortCodeSchema.optional() });

export interface CohortMilestoneRef {
  position: number;
  title: string;
  moduleId: string;
  moduleTitle: string;
  dueOn: string;
}

/** One row of /admin/cohorts. */
export interface AdminCohortRow {
  id: string;
  code: string;
  title: string;
  track: { slug: string; title: string };
  startsOn: string;
  endsOn: string;
  /** enrollments with this cohort code (any status): deleting is allowed only at 0 */
  members: number;
  milestones: CohortMilestoneRef[];
}

/** GET /admin/cohorts (admin only) */
export interface AdminCohortsView {
  cohorts: AdminCohortRow[];
  /** active tracks and their active chapters, for the form */
  tracks: { slug: string; title: string; modules: { id: string; title: string }[] }[];
}

/** Week X of Y, weeks start on Monday (Vietnam). Before the start week = 0, after the end = weeks. */
export interface CohortWeek {
  phase: 'upcoming' | 'running' | 'ended';
  week: number;
  weeks: number;
}

/** GET /me/cohorts → the small "Đợt …" chip of the track page and the dashboard. */
export interface CohortChip {
  trackSlug: string;
  code: string;
  title: string;
  week: CohortWeek;
  /** the first milestone due today or later, null when none is left */
  next: { title: string; dueOn: string } | null;
}

/** GET /tracks/:slug/cohort/invite?code= → what the invitation banner shows. */
export interface CohortInvite {
  code: string;
  title: string;
  startsOn: string;
  endsOn: string;
  /** the viewer is already in this cohort */
  joined: boolean;
  /** the last day is over: nobody can join any more */
  ended: boolean;
}

/** The viewer against the milestones: never compared with named people (PRD F18). */
export type CohortStanding =
  { kind: 'ahead' } | { kind: 'on_time' } | { kind: 'behind'; milestones: number };

export interface CohortMilestoneProgress extends CohortMilestoneRef {
  /** % of the cohort's learners (not staff) who finished this chapter, 0–100 */
  reachedPercent: number;
  /** the viewer finished it; null when the viewer is not in the cohort */
  done: boolean | null;
}

/** GET /tracks/:slug/cohort */
export interface CohortPage {
  code: string;
  title: string;
  track: { slug: string; title: string };
  startsOn: string;
  endsOn: string;
  week: CohortWeek;
  learners: number;
  milestones: CohortMilestoneProgress[];
  /** null when the viewer is not in the cohort (a mentor or admin looking) */
  standing: CohortStanding | null;
}
