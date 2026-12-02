import {
  MAX_TAG_FILTERS,
  TRACK_LEVELS,
  type TrackLevel,
  type TrackProgress,
  type TrackSummary,
} from '@hub/shared';

/**
 * Pure helpers for the track catalog page (app/tracks/page.tsx), tested in catalog.test.ts.
 */

export interface CatalogFilters {
  q?: string;
  level?: TrackLevel;
  /** Selected tags; a track matches when it has any of them. Always set, maybe empty. */
  tags: string[];
}

/**
 * Reads ?q=&level=&tag= from the URL, dropping an empty search, an unknown level and
 * blank or repeated tags. `tag` repeats (`?tag=sql&tag=git`), so Next gives an array.
 */
export function parseFilters(params: {
  q?: string;
  level?: string;
  tag?: string | string[];
}): CatalogFilters {
  const q = params.q?.trim() || undefined;
  const level = (TRACK_LEVELS as readonly string[]).includes(params.level ?? '')
    ? (params.level as TrackLevel)
    : undefined;
  const rawTags = params.tag === undefined ? [] : [params.tag].flat();
  const tags = [...new Set(rawTags.map((tag) => tag.trim()).filter(Boolean))].slice(
    0,
    MAX_TAG_FILTERS,
  );
  return { q, level, tags };
}

/** Query string for both GET /tracks and the /tracks page URL. */
export function tracksQuery(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.level) params.set('level', filters.level);
  for (const tag of filters.tags) params.append('tag', tag);
  return params.toString();
}

/** True when any filter is set, so the page shows the filtered heading. */
export function hasFilters(filters: CatalogFilters): boolean {
  return Boolean(filters.q || filters.level || filters.tags.length);
}

/**
 * Link for a tag chip: adds the tag to the current filters, or removes it when it is
 * already selected. Search and level are kept, so filters combine.
 */
export function toggleTagHref(filters: CatalogFilters, tag: string): string {
  const tags = filters.tags.includes(tag)
    ? filters.tags.filter((t) => t !== tag)
    : [...filters.tags, tag];
  const query = tracksQuery({ ...filters, tags });
  return query ? `/tracks?${query}` : '/tracks';
}

/** Display labels for common track tags (#266). Falls back to the raw tag when unknown. */
const TAG_LABELS: Record<string, string> = {
  sql: 'SQL',
  postgresql: 'PostgreSQL',
  database: 'Cơ sở dữ liệu',
  'github-actions': 'GitHub Actions',
  'ci-cd': 'CI/CD',
  automation: 'Tự động hóa',
  docker: 'Docker',
  'docker-compose': 'Docker Compose',
  container: 'Container',
  containers: 'Container',
  compose: 'Compose',
  devops: 'DevOps',
  discord: 'Discord',
  webhook: 'Webhook',
  oauth2: 'OAuth2',
  git: 'Git',
  github: 'GitHub',
  'github-pages': 'GitHub Pages',
  ghcr: 'GHCR',
  http: 'HTTP',
  json: 'JSON',
  deployment: 'Triển khai',
  portfolio: 'Portfolio',
  queries: 'Truy vấn',
  security: 'Bảo mật',
};

export function tagLabel(tag: string): string {
  return TAG_LABELS[tag.toLowerCase()] ?? tag;
}

/**
 * Picks up to `limit` tags for a track card (default 2 per #266), placing active filter tags
 * first so a member can always see what matched their filter.
 */
export function visibleTrackTags(
  tags: string[],
  selected: string[],
  limit = 2,
): { visible: string[]; hiddenCount: number } {
  const ordered = [
    ...tags.filter((t) => selected.includes(t)),
    ...tags.filter((t) => !selected.includes(t)),
  ];
  const visible = ordered.slice(0, limit);
  return { visible, hiddenCount: Math.max(0, ordered.length - visible.length) };
}

/**
 * Whether a track needs no prerequisites ("Không cần biết trước", #243, #266).
 * Uses incoming prerequisite edges from /roadmap when loaded; falls back to beginner tracks
 * in the SQL/Discord starter families if /roadmap is unavailable.
 */
export function isStarterTrack(
  track: Pick<TrackSummary, 'slug' | 'level' | 'tags'>,
  tracksWithPrereqs?: ReadonlySet<string>,
): boolean {
  if (track.level !== 'beginner') return false;
  if (tracksWithPrereqs) return !tracksWithPrereqs.has(track.slug);
  const haystack = `${track.slug} ${track.tags.join(' ')}`.toLowerCase();
  return /\b(sql|discord|git)\b/.test(haystack);
}

/**
 * Sorts starter ("Không cần biết trước") tracks first when no search/filter is active (#266),
 * preserving relative order within each group.
 */
export function sortTracksForCatalog(
  tracks: TrackSummary[],
  filters: CatalogFilters,
  tracksWithPrereqs?: ReadonlySet<string>,
): TrackSummary[] {
  if (hasFilters(filters)) return tracks;
  const starters: TrackSummary[] = [];
  const rest: TrackSummary[] = [];
  for (const track of tracks) {
    (isStarterTrack(track, tracksWithPrereqs) ? starters : rest).push(track);
  }
  return [...starters, ...rest];
}

/**
 * slug → percent for every track the member is enrolled in. A completed track maps to
 * 100 so its card says "Đã hoàn thành" even if content was added after completion.
 */
export function progressBySlug(enrollments: TrackProgress[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const track of enrollments) {
    map.set(track.slug, track.status === 'completed' ? 100 : track.percent);
  }
  return map;
}
