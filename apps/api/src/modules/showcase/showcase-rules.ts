import type { Prisma } from '@prisma/client';
import {
  REPORT_NO_COHORT,
  isSafeHttpsUrl,
  type PersonRef,
  type ShowcaseEntry,
  type ShowcaseQuery,
} from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';

/**
 * Rules for the showcase (learning-hub#140). Pure functions, tested in
 * showcase-rules.spec.ts; the service only loads rows and calls these.
 */

/** One of the member's submissions of the capstone, newest first. */
export interface CapstoneSubmission {
  status: string;
  sourceUrl: string | null;
}

/**
 * The repo link of the showcase entry: the newest APPROVED submission with a safe https
 * link. The member never types it, so the showcase only links to work a mentor accepted.
 */
export function approvedRepoUrl(newestFirst: CapstoneSubmission[]): string | null {
  for (const s of newestFirst) {
    if (s.status === 'approved' && s.sourceUrl && isSafeHttpsUrl(s.sourceUrl)) return s.sourceUrl;
  }
  return null;
}

/** Publishing needs an approved capstone; returns the repo link to store. */
export function assertCanPublish(repoUrl: string | null): string {
  if (!repoUrl) {
    throw DomainError.conflict(
      'Bài dự án cuối khóa cần được mentor duyệt trước khi đăng lên trang trưng bày.',
    );
  }
  return repoUrl;
}

/** The owner may take their entry down at any time; an admin may take down any entry. */
export function canRemoveEntry(viewer: Pick<AuthUser, 'id' | 'roles'>, ownerId: string): boolean {
  return viewer.id === ownerId || viewer.roles.includes('admin');
}

/** A `showcase_entries` row with what the page shows. */
export interface ShowcaseRow {
  id: string;
  userId: string;
  title: string;
  description: string;
  repoUrl: string;
  demoUrl: string | null;
  publishedAt: Date;
  user: PersonRef;
  track: { slug: string; title: string };
  exercise: { id: string; title: string };
}

export function toShowcaseEntry(
  row: ShowcaseRow,
  viewer: Pick<AuthUser, 'id' | 'roles'>,
): ShowcaseEntry {
  return {
    id: row.id,
    member: row.user,
    track: row.track,
    exercise: row.exercise,
    title: row.title || row.exercise.title,
    description: row.description,
    repoUrl: row.repoUrl,
    demoUrl: row.demoUrl,
    publishedAt: row.publishedAt.toISOString(),
    canRemove: canRemoveEntry(viewer, row.userId),
  };
}

/** Suspended or deleted members drop off the showcase (their rows stay). */
const VISIBLE_MEMBER = { status: 'active', deletedAt: null };

/**
 * Which entries GET /showcase lists (learning-hub#140). Only active tracks and visible
 * members. The cohort is the owner's enrollment in the entry's own track, the same rule as
 * `cohortFilter` in reports/learner-sql.ts:
 *
 * - a cohort code: the entry's track runs that cohort and the owner joined it (a code is
 *   unique and belongs to one track, so this is their enrollment in the entry's track);
 * - REPORT_NO_COHORT ("-"): the owner's enrollment in the entry's track has no cohort.
 *   Prisma cannot compare two columns of a relation filter, so this lists the active tracks
 *   (`trackSlugs`, or only the chosen one) and matches each track with its own enrollment.
 *
 * `owner` (from a certificate) narrows the list to one member's entries in one track.
 */
export function showcaseEntryWhere(
  query: Pick<ShowcaseQuery, 'track' | 'cohort' | 'member'>,
  trackSlugs: string[],
  owner?: { userId: string; trackId: string },
): Prisma.ShowcaseEntryWhereInput {
  const and: Prisma.ShowcaseEntryWhereInput[] = [
    { track: { status: 'active', ...(query.track ? { slug: query.track } : {}) } },
    { user: VISIBLE_MEMBER },
  ];
  if (query.member) {
    and.push({ user: { githubLogin: { equals: query.member, mode: 'insensitive' } } });
  }
  if (owner) and.push({ userId: owner.userId, trackId: owner.trackId });
  if (query.cohort === REPORT_NO_COHORT) {
    const slugs = query.track ? [query.track] : trackSlugs;
    and.push({
      OR: slugs.map((slug) => ({
        track: { slug },
        user: { enrollments: { some: { cohort: null, track: { slug } } } },
      })),
    });
  } else if (query.cohort) {
    const code = query.cohort;
    and.push(
      { track: { cohorts: { some: { code } } } },
      { user: { enrollments: { some: { cohort: code } } } },
    );
  }
  return { AND: and };
}
