import { isSafeHttpsUrl, type PersonRef, type ShowcaseEntry } from '@hub/shared';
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
    description: row.description,
    repoUrl: row.repoUrl,
    demoUrl: row.demoUrl,
    publishedAt: row.publishedAt.toISOString(),
    canRemove: canRemoveEntry(viewer, row.userId),
  };
}
