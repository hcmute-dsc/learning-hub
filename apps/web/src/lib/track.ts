import 'server-only';
import type {
  TrackDocPage,
  TrackDocView,
  TrackDownloadsView,
  TrackGlossaryView,
  TrackItemsProgress,
  TrackLevel,
  PersonRef,
  TrackContributor,
  TrackStats,
} from '@hub/shared';
import type { ModuleOutlineData } from '@/components/learn/ModuleOutline';
import { downloadLinks, type DownloadLinks } from '@/components/track/downloads';
import { canSeeStats, type TrackDocFlags } from '@/components/track/track-docs';
import { api, ApiError, apiOrNotFound, getMe } from './api';

/** GET /tracks/:slug (catalog module; the type is not in @hub/shared yet). */
export interface TrackDetail {
  slug: string;
  title: string;
  summary: string | null;
  level: TrackLevel;
  estHours: number | null;
  tags: string[];
  /** "Bạn sẽ học được gì" from track.yaml (learning-hub#167); empty until the next publish */
  outcomes: string[];
  /** "Người đóng góp" (maintainers of track.yaml), shown to visitors only (learning-hub#337) */
  maintainers: TrackContributor[];
  starterRepo: string | null;
  /** which optional pages the track has ("Cài đặt", "Tài liệu thêm") */
  docs: TrackDocFlags;
  /** the track has a "Từ vựng" page (glossary.yaml, learning-hub#106) */
  hasGlossary?: boolean;
  /** the "Cài đặt" tab offers files to download (learning-hub#170) */
  hasDownloads?: boolean;
  source: { repo: string; commitSha: string; path: string };
  modules: ModuleOutlineData[];
}

/** Track outline (404 page when the slug is unknown). Used by the track and lesson pages. */
export async function loadTrack(slug: string): Promise<TrackDetail> {
  return (await apiOrNotFound<{ data: TrackDetail }>(`/tracks/${encodeURIComponent(slug)}`)).data;
}

/** Status of every lesson and exercise of the track for the signed-in member. */
export async function loadTrackProgress(slug: string): Promise<TrackItemsProgress> {
  return (await api<{ data: TrackItemsProgress }>(`/tracks/${encodeURIComponent(slug)}/progress`))
    .data;
}

/** "Cài đặt" or "Tài liệu thêm" of a track (404 page when the track has no such page). */
export async function loadTrackDoc(slug: string, page: TrackDocPage): Promise<TrackDocView> {
  return (
    await apiOrNotFound<{ data: TrackDocView }>(
      `/tracks/${encodeURIComponent(slug)}/docs/${encodeURIComponent(page)}`,
    )
  ).data;
}

/** Download bundles of a track (members only, learning-hub#170); 404 page for a bad slug. */
export async function loadTrackDownloads(slug: string): Promise<TrackDownloadsView> {
  return (
    await apiOrNotFound<{ data: TrackDownloadsView }>(
      `/tracks/${encodeURIComponent(slug)}/downloads`,
    )
  ).data;
}

/**
 * Links from a lesson into the track's downloads (`downloadLinks`), or null when the track
 * has none or the viewer is not a signed-in member. Only links depend on it, so an API error
 * leaves them pointing at GitHub instead of breaking the lesson page.
 */
export async function loadDownloadLinks(
  track: Pick<TrackDetail, 'slug' | 'hasDownloads' | 'source'>,
): Promise<DownloadLinks | null> {
  if (!track.hasDownloads || (await getMe())?.status !== 'active') return null;
  try {
    const view = await api<{ data: TrackDownloadsView }>(
      `/tracks/${encodeURIComponent(track.slug)}/downloads`,
    );
    return downloadLinks(track.source.path, view.data);
  } catch (e) {
    if (e instanceof ApiError) return null;
    throw e; // Next's redirect and not-found signals
  }
}

/** "Từ vựng" of a track (404 page when the track has no glossary). */
export async function loadTrackGlossary(slug: string): Promise<TrackGlossaryView> {
  return (
    await apiOrNotFound<{ data: TrackGlossaryView }>(`/tracks/${encodeURIComponent(slug)}/glossary`)
  ).data;
}

/** A mentor as the public track page shows them: no user id (learning-hub#165). */
export type PublicPerson = Omit<PersonRef, 'id'>;

/** Mentors in charge of the track (learning-hub#120); empty when none is assigned yet. */
export async function loadTrackMentors(slug: string): Promise<PublicPerson[]> {
  return (await api<{ data: PublicPerson[] }>(`/tracks/${encodeURIComponent(slug)}/mentors`)).data;
}

/**
 * Whether the signed-in viewer may open "Thống kê" of a track (learning-hub#118): admins and
 * mentors, for every track (`canSeeStats`). The API checks the same rule again.
 */
export async function canSeeTrackStats(): Promise<boolean> {
  const me = await getMe();
  return me ? canSeeStats(me.roles) : false;
}

/**
 * Statistics of a track, of one cohort when `cohort` is given (learning-hub#152); null when
 * the viewer may not see them (403). 404 page for a bad slug.
 */
export async function loadTrackStats(
  slug: string,
  days: number,
  cohort: string | null = null,
): Promise<TrackStats | null> {
  const query = new URLSearchParams({ days: String(days) });
  if (cohort) query.set('cohort', cohort);
  try {
    return (
      await apiOrNotFound<{ data: TrackStats }>(
        `/tracks/${encodeURIComponent(slug)}/stats?${query.toString()}`,
      )
    ).data;
  } catch (e) {
    if (e instanceof ApiError && e.problem.status === 403) return null;
    throw e;
  }
}
