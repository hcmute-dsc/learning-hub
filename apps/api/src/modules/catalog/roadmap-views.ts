import type { Roadmap } from '@hub/content';
import type { RoadmapNodeView, RoadmapView, TrackLevel } from '@hub/shared';

/** What the map needs to know about one track of the catalog (active or archived). */
export interface RoadmapCatalogTrack {
  slug: string;
  title: string;
  summary: string | null;
  level: string;
  estHours: number | null;
  status: string;
  modules: {
    slug: string;
    title: string;
    summary: string | null;
    position: number;
    status: string;
  }[];
}

export const EMPTY_ROADMAP: RoadmapView = { lanes: [], nodes: [], edges: [], rows: 0 };

/** Same anchor as the track page's chapters (web components/learn/links.ts moduleAnchor). */
const moduleHref = (track: string, module: string) => `/tracks/${track}#module-${module}`;

/**
 * GET /roadmap (learning-hub#187): the map stored with the published content version, with
 * titles, summaries and links from today's catalog. A node whose track or chapter is not
 * active any more is shown as planned (no link), so an archived track never leaves a
 * broken link on the map. Lanes left without nodes are dropped.
 */
export function toRoadmapView(
  stored: Roadmap | null,
  tracks: readonly RoadmapCatalogTrack[],
): RoadmapView {
  if (!stored) return EMPTY_ROADMAP;
  const bySlug = new Map(tracks.map((t) => [t.slug, t]));

  const nodes = stored.nodes.map((n): RoadmapNodeView => {
    const track = n.track ? bySlug.get(n.track) : undefined;
    const activeTrack = track?.status === 'active' ? track : undefined;
    const module = n.module
      ? activeTrack?.modules.find((m) => m.slug === n.module && m.status === 'active')
      : undefined;
    const base = {
      id: n.id,
      lane: n.lane,
      row: n.row,
      trackSlug: null,
      trackTitle: null,
      moduleSlug: null,
      modulePosition: null,
      href: null,
      level: null,
      estHours: null,
    };
    if (activeTrack && n.module && module) {
      return {
        ...base,
        kind: 'module',
        title: n.title ?? module.title,
        summary: n.summary ?? module.summary,
        trackSlug: activeTrack.slug,
        trackTitle: activeTrack.title,
        moduleSlug: module.slug,
        modulePosition: module.position,
        href: moduleHref(activeTrack.slug, module.slug),
        level: activeTrack.level as TrackLevel,
      };
    }
    if (activeTrack && !n.module) {
      return {
        ...base,
        kind: 'track',
        title: n.title ?? activeTrack.title,
        summary: n.summary ?? activeTrack.summary,
        trackSlug: activeTrack.slug,
        href: `/tracks/${activeTrack.slug}`,
        level: activeTrack.level as TrackLevel,
        estHours: activeTrack.estHours,
      };
    }
    // planned, or content that is no longer active: keep the topic, without a link
    const fallback = n.module
      ? track?.modules.find((m) => m.slug === n.module)?.title
      : track?.title;
    return {
      ...base,
      kind: 'planned',
      title: n.title ?? fallback ?? n.id,
      summary: n.summary,
      ...(n.externalUrl ? { externalUrl: n.externalUrl } : {}),
    };
  });

  const usedLanes = new Set(nodes.map((n) => n.lane));
  return {
    lanes: stored.lanes.filter((l) => usedLanes.has(l.id)),
    nodes,
    edges: stored.edges,
    rows: nodes.reduce((max, n) => Math.max(max, n.row + 1), 0),
  };
}
