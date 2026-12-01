import { z } from 'zod';
import { CERTIFICATE_CODE } from './certificate';
import { trackStatsCohortSchema } from './track-stats';
import { GITHUB_LOGIN_PATTERN, TRACK_SLUG_PATTERN, type PersonRef } from './review';

/**
 * Capstone projects and the showcase (learning-hub#140). A track marks one `project`
 * exercise as its capstone (CONTENT-SPECIFICATION §3.4). Once a member's capstone is
 * approved, they may publish it on /showcase with a name, a short description and an optional
 * demo link; the repo link is their approved submission. Table `showcase_entries` (DATABASE.md).
 */

export const SHOWCASE_TITLE_MAX = 80;
export const SHOWCASE_DESCRIPTION_MAX = 500;
export const SHOWCASE_URL_MAX = 500;

/**
 * A link every member may click: https only (so no `javascript:` or `data:`), no
 * `user:password@`, and a host with a dot. Used by the form and again by the API.
 */
export function isSafeHttpsUrl(value: string): boolean {
  // The URL parser also accepts `HTTPS://x`, `https:x.com` and `https:\\x.com`; the
  // `showcase_entries` CHECK (LIKE 'https://%') does not, so those would be a 500, not a 400.
  if (value.length > SHOWCASE_URL_MAX || !value.startsWith('https://')) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    url.hostname.includes('.')
  );
}

const httpsUrl = z
  .string()
  .trim()
  .refine(isSafeHttpsUrl, 'Link phải là một địa chỉ https:// đầy đủ');

/** PUT /api/v1/showcase/capstones/:exerciseId → { data: ShowcaseEntry } (publish or edit) */
export const publishShowcaseSchema = z
  .object({
    title: z.string().trim().min(1, 'Hãy đặt tên cho dự án').max(SHOWCASE_TITLE_MAX),
    description: z
      .string()
      .trim()
      .min(1, 'Hãy viết vài dòng giới thiệu dự án')
      .max(SHOWCASE_DESCRIPTION_MAX),
    /** empty string or missing: no demo */
    demoUrl: z
      .union([z.literal(''), httpsUrl])
      .optional()
      .transform((v) => v || null),
  })
  .strict();
export type PublishShowcaseInput = z.input<typeof publishShowcaseSchema>;
export type PublishShowcaseData = z.infer<typeof publishShowcaseSchema>;

/**
 * GET /api/v1/showcase?track=&cohort=&member=&certificate= (any signed-in member)
 *
 * - `cohort`: a cohort code (đợt học), or REPORT_NO_COHORT ("-") for members who learn the
 *   entry's track on their own, like the cohort filter of the reports (learning-hub#152).
 *   It follows the owner's enrollment in the entry's track (`enrollments.cohort`).
 * - `certificate`: the entries behind one certificate (its member and track), so the
 *   certificate page can link to them without making the member's login public.
 */
export const showcaseQuerySchema = z
  .object({
    track: z.string().max(80).regex(TRACK_SLUG_PATTERN).optional(),
    cohort: trackStatsCohortSchema.optional(),
    member: z.string().regex(GITHUB_LOGIN_PATTERN).optional(),
    certificate: z.string().regex(CERTIFICATE_CODE).optional(),
  })
  .strict();
export type ShowcaseQuery = z.infer<typeof showcaseQuerySchema>;

export interface ShowcaseEntry {
  id: string;
  member: PersonRef;
  track: { slug: string; title: string };
  exercise: { id: string; title: string };
  /** the project's name; the exercise title for entries published before it existed */
  title: string;
  description: string;
  /** https only: the member's approved pull request or repo */
  repoUrl: string;
  /** https only */
  demoUrl: string | null;
  publishedAt: string;
  /** the viewer may take it down: their own entry, or any entry for an admin */
  canRemove: boolean;
}

/** A cohort (đợt học) the showcase can be filtered by. */
export interface ShowcaseCohortOption {
  code: string;
  title: string;
  trackSlug: string;
}

export interface ShowcaseList {
  filters: { track: string | null; cohort: string | null; member: string | null };
  /** active tracks, and the cohorts of those tracks (newest first) */
  options: { tracks: { slug: string; title: string }[]; cohorts: ShowcaseCohortOption[] };
  entries: ShowcaseEntry[];
}

/** GET /api/v1/showcase/capstones/:exerciseId: the viewer's own capstone and entry. */
export interface MyCapstoneShowcase {
  /** the approved submission's link; null until the capstone is approved */
  repoUrl: string | null;
  /** null while not published */
  entry: ShowcaseEntry | null;
}
