import {
  GITHUB_LOGIN_PATTERN,
  REPORT_NO_COHORT,
  TRACK_SLUG_PATTERN,
  publishShowcaseSchema,
  trackStatsCohortSchema,
  type PublishShowcaseData,
  type ShowcaseCohortOption,
  type ShowcaseEntry,
} from '@hub/shared';

/**
 * Pure helpers for /showcase and the capstone form (learning-hub#140), tested in
 * showcase.test.ts. The filters live in the URL, so a filtered page can be shared.
 */

export interface ShowcaseFilter {
  /** track slug; undefined = every track */
  track?: string;
  /** cohort code, or REPORT_NO_COHORT ("-") for members learning on their own */
  cohort?: string;
  /** GitHub login: one member's projects (link from their profile) */
  member?: string;
}

type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Read the filters from the URL; anything malformed is dropped (shows every entry). */
export function parseShowcaseFilter(params: Params): ShowcaseFilter {
  const track = first(params.track);
  const cohort = first(params.cohort);
  const member = first(params.member);
  return {
    track: track && TRACK_SLUG_PATTERN.test(track) ? track : undefined,
    cohort: cohort && trackStatsCohortSchema.safeParse(cohort).success ? cohort : undefined,
    member: member && GITHUB_LOGIN_PATTERN.test(member) ? member : undefined,
  };
}

/** The query string for the API and the page (without "?"; may be empty). */
export function showcaseSearch(f: ShowcaseFilter): string {
  const params = new URLSearchParams();
  if (f.track) params.set('track', f.track);
  if (f.cohort) params.set('cohort', f.cohort);
  if (f.member) params.set('member', f.member);
  return params.toString();
}

/** Link to /showcase with these filters. */
export function showcaseHref(f: ShowcaseFilter): string {
  const search = showcaseSearch(f);
  return search ? `/showcase?${search}` : '/showcase';
}

/** The cohorts the cohort menu offers: those of the chosen track, or all of them. */
export function cohortChoices(
  cohorts: ShowcaseCohortOption[],
  track: string | undefined,
): ShowcaseCohortOption[] {
  return track ? cohorts.filter((c) => c.trackSlug === track) : cohorts;
}

/**
 * Filters after picking a track. A cohort of another track would list nothing, so it is
 * dropped; "-" (no cohort) makes sense in every track and stays.
 */
export function withTrack(
  f: ShowcaseFilter,
  track: string | undefined,
  cohorts: ShowcaseCohortOption[],
): ShowcaseFilter {
  const keep =
    !f.cohort ||
    f.cohort === REPORT_NO_COHORT ||
    cohortChoices(cohorts, track).some((c) => c.code === f.cohort);
  return { ...f, track, cohort: keep ? f.cohort : undefined };
}

/**
 * Filters after picking a cohort. A cohort belongs to one track, so that track is chosen
 * too; that way the track menu always matches what is listed.
 */
export function withCohort(
  f: ShowcaseFilter,
  cohort: string | undefined,
  cohorts: ShowcaseCohortOption[],
): ShowcaseFilter {
  const owner = cohorts.find((c) => c.code === cohort);
  return { ...f, cohort, track: owner ? owner.trackSlug : f.track };
}

/** Label of a cohort in the menu: its title, plus the track when every track is listed. */
export function cohortLabel(
  cohort: ShowcaseCohortOption,
  tracks: { slug: string; title: string }[],
  trackChosen: boolean,
): string {
  if (trackChosen) return cohort.title;
  const track = tracks.find((t) => t.slug === cohort.trackSlug);
  return track ? `${cohort.title} · ${track.title}` : cohort.title;
}

/** Short text for a link on a card: "github.com/alice/shop" (no scheme, no trailing /). */
export function linkLabel(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`.replace(/\/+$/, '');
  } catch {
    return url;
  }
}

/** The entries of one member, newest first: the link from their profile. */
export function memberShowcaseHref(login: string): string {
  return showcaseHref({ member: login });
}

/** Link from a certificate to its member's projects in that track; null when none. */
export function certificateShowcaseHref(entries: ShowcaseEntry[]): string | null {
  const entry = entries[0];
  return entry ? showcaseHref({ track: entry.track.slug, member: entry.member.githubLogin }) : null;
}

export interface ShowcaseFormValues {
  title: string;
  description: string;
  demoUrl: string;
}

export type ShowcaseFormErrors = Partial<Record<keyof ShowcaseFormValues, string>>;

/** The form starts from the published entry, or empty. */
export function formValuesFrom(entry: ShowcaseEntry | null): ShowcaseFormValues {
  return {
    title: entry?.title ?? '',
    description: entry?.description ?? '',
    demoUrl: entry?.demoUrl ?? '',
  };
}

/**
 * Checks the form with the API's own schema, so the member sees mistakes before sending.
 * Messages are per field, in plain Vietnamese.
 */
export function checkShowcaseForm(
  values: ShowcaseFormValues,
): { ok: true; data: PublishShowcaseData } | { ok: false; errors: ShowcaseFormErrors } {
  const parsed = publishShowcaseSchema.safeParse(values);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: ShowcaseFormErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof ShowcaseFormValues;
    errors[field] ??= FIELD_MESSAGE[field];
  }
  return { ok: false, errors };
}

const FIELD_MESSAGE: Record<keyof ShowcaseFormValues, string> = {
  title: 'Hãy đặt tên cho dự án (tối đa 80 ký tự).',
  description: 'Hãy viết vài dòng giới thiệu dự án (tối đa 500 ký tự).',
  demoUrl: 'Link demo phải là một địa chỉ đầy đủ, bắt đầu bằng https://',
};
