import type {
  MyRoadmapProgress,
  NextItem,
  RoadmapEdgeKind,
  RoadmapLaneView,
  RoadmapNodeProgress,
  RoadmapNodeView,
  RoadmapView,
  TrackItemsProgress,
} from '@hub/shared';
import type { ModuleOutlineData } from '@/components/learn/ModuleOutline';
import { itemHref, moduleHref } from '@/components/learn/links';
import { listTrackItems } from '@/components/track/track-items';
import { LEVEL_LABEL } from '@/lib/labels';

/**
 * "Bản đồ học" (learning-hub#187, #231). Pure helpers for the /roadmap page, tested in
 * roadmap.test.ts. The API gives each node its lane and row; the page lays the lanes along
 * one vertical spine (like roadmap.sh), and builds the data of the detail panel.
 */

/**
 * Anchor of a node on /roadmap: `#node-<id>` opens its panel (shareable link). Kept here,
 * not in a 'use client' file: the server page calls it too (learning-hub#276).
 */
export const nodeAnchor = (id: string) => `node-${id}`;

/** Id of the detail panel, for `aria-controls`. */
export const PANEL_ID = 'roadmap-panel';

export type Side = 'left' | 'right';

export interface PlacedNode {
  node: RoadmapNodeView;
  /** which side of the spine the card sits on, on wide screens */
  side: Side;
}

export interface LaneGroup {
  lane: RoadmapLaneView;
  /** in row order, top to bottom */
  nodes: PlacedNode[];
}

/**
 * Lanes in file order, each a stop on the spine, with its nodes top to bottom (row order).
 * The nodes zigzag left and right of the spine, each on its own line, so every card joins
 * the spine with one short line and no line ever crosses another (learning-hub#231). The
 * zigzag continues from lane to lane, so a one-topic lane does not always sit on the left.
 * Lanes without nodes are left out.
 */
export function laneGroups(map: RoadmapView): LaneGroup[] {
  let count = 0;
  return map.lanes
    .map((lane) => ({
      lane,
      nodes: map.nodes.filter((n) => n.lane === lane.id).sort((a, b) => a.row - b.row),
    }))
    .filter((g) => g.nodes.length > 0)
    .map((g) => ({
      lane: g.lane,
      nodes: g.nodes.map((node) => ({ node, side: count++ % 2 === 0 ? 'left' : 'right' })),
    }));
}

export interface Relation {
  /** how the sentence starts, e.g. "Cần học trước" */
  label: string;
  kind: RoadmapEdgeKind;
  nodes: { id: string; title: string }[];
}

const RELATION = {
  required: 'Cần học trước',
  before: 'Nên học trước',
  next: 'Nên học tiếp',
  related: 'Liên quan',
} as const;

/**
 * The relations of one node, in words, from the point of view of that node:
 * - a prerequisite edge into it → "Cần học trước"
 * - a next edge into it → "Nên học trước" (the topic that usually comes before)
 * - prerequisite and next edges out of it → "Nên học tiếp"
 * - optional edges either way → "Liên quan"
 */
export function relationsOf(map: RoadmapView, nodeId: string): Relation[] {
  const title = new Map(map.nodes.map((n) => [n.id, n.title]));
  const ref = (id: string) => ({ id, title: title.get(id) ?? id });
  const groups: Record<keyof typeof RELATION, string[]> = {
    required: [],
    before: [],
    next: [],
    related: [],
  };
  for (const e of map.edges) {
    if (e.kind === 'optional') {
      if (e.to === nodeId) groups.related.push(e.from);
      if (e.from === nodeId) groups.related.push(e.to);
    } else if (e.from === nodeId) {
      groups.next.push(e.to);
    } else if (e.to === nodeId) {
      (e.kind === 'prerequisite' ? groups.required : groups.before).push(e.from);
    }
  }
  const kinds: Record<keyof typeof RELATION, RoadmapEdgeKind> = {
    required: 'prerequisite',
    before: 'next',
    next: 'next',
    related: 'optional',
  };
  return (Object.keys(RELATION) as (keyof typeof RELATION)[])
    .filter((key) => groups[key].length > 0)
    .map((key) => ({ label: RELATION[key], kind: kinds[key], nodes: groups[key].map(ref) }));
}

/**
 * The nodes to light up when one is selected or hovered, each with how it relates to it
 * ("Cần học trước"…). Every other node is dimmed (learning-hub#231).
 */
export function highlightOf(map: RoadmapView, nodeId: string | null): Map<string, string> {
  const result = new Map<string, string>();
  if (!nodeId) return result;
  for (const rel of relationsOf(map, nodeId)) {
    for (const n of rel.nodes) if (!result.has(n.id)) result.set(n.id, rel.label);
  }
  return result;
}

/** Status of a node for the member, or null when nobody is signed in / the node is planned. */
export function statusOf(
  node: RoadmapNodeView,
  progress: MyRoadmapProgress | null,
): RoadmapNodeProgress | null {
  if (!progress || node.kind === 'planned') return null;
  return (
    progress.nodes[node.id] ?? {
      status: 'not_started',
      percent: 0,
      items: { done: 0, total: 0 },
    }
  );
}

/** Short status text, shown next to the icon so colour is never the only signal. */
export function statusLabel(status: RoadmapNodeProgress): string {
  if (status.status === 'done') return 'Đã xong';
  if (status.status === 'in_progress') return `Đang học · ${Math.round(status.percent)}%`;
  return 'Chưa bắt đầu';
}

/** "Đã xong 2/7 chủ đề" over every node that has content. */
export function doneCount(
  map: RoadmapView,
  progress: MyRoadmapProgress,
): { done: number; total: number } {
  const open = map.nodes.filter((n) => n.kind !== 'planned');
  return {
    done: open.filter((n) => progress.nodes[n.id]?.status === 'done').length,
    total: open.length,
  };
}

/** The line above a node's title: level and hours, chapter of which track, or "Sắp có". */
export function kickerOf(node: RoadmapNodeView): string {
  if (node.kind === 'planned') return 'Sắp có';
  if (node.kind === 'module') return `Chương ${node.modulePosition} · ${node.trackTitle}`;
  const level = node.level ? LEVEL_LABEL[node.level] : 'Lộ trình';
  return node.estHours ? `${level} · ~${node.estHours} giờ` : level;
}

// ------------------------------------------------------------------ detail panel

/** What the panel needs from GET /tracks/:slug. */
export interface DetailTrack {
  outcomes: string[];
  modules: Pick<ModuleOutlineData, 'slug' | 'title' | 'lessons' | 'exercises'>[];
}

export interface DetailItem {
  id: string;
  kind: 'lesson' | 'exercise';
  title: string;
  href: string;
  done: boolean;
  /** exact status ("Chờ mentor review"…), null for guests */
  statusText: string | null;
}

export interface DetailChapter {
  slug: string;
  /** 1-based, as on the track page */
  position: number;
  title: string;
  href: string;
  done: number;
  total: number;
  items: DetailItem[];
}

/** Everything the detail panel of one node shows (learning-hub#231). */
export interface NodeDetail {
  id: string;
  kind: RoadmapNodeView['kind'];
  title: string;
  kicker: string;
  summary: string | null;
  /** the track or chapter page */
  href: string | null;
  /** "Bạn sẽ học được gì": a whole track only */
  outcomes: string[];
  /** a track: every chapter; a chapter: only that one */
  chapters: DetailChapter[];
  relations: Relation[];
  status: RoadmapNodeProgress | null;
  /** "Bắt đầu học" / "Tiếp tục: …"; null for a planned topic */
  action: { label: string; href: string } | null;
}

/**
 * The panel of one node. `track` is null for a planned topic (or when its track could not be
 * loaded); `trackProgress` is null for guests and for members not enrolled in the track.
 */
export function nodeDetail(
  map: RoadmapView,
  node: RoadmapNodeView,
  track: DetailTrack | null,
  progress: MyRoadmapProgress | null,
  trackProgress: TrackItemsProgress | null,
): NodeDetail {
  const signedIn = progress !== null;
  const items = {
    lessons: trackProgress?.lessons ?? {},
    exercises: trackProgress?.exercises ?? {},
  };
  const modules = track
    ? track.modules
        .map((m, index) => ({ m, position: index + 1 }))
        .filter(({ m }) => node.kind !== 'module' || m.slug === node.moduleSlug)
    : [];
  const chapters: DetailChapter[] = modules.map(({ m, position }) => {
    const list = listTrackItems([m], items).map((i): DetailItem => ({
      id: i.id,
      kind: i.kind,
      title: i.title,
      href: i.href,
      done: i.tone === 'done',
      statusText: signedIn ? i.statusText : null,
    }));
    return {
      slug: m.slug,
      position,
      title: m.title,
      href: moduleHref(node.trackSlug ?? '', m.slug),
      done: list.filter((i) => i.done).length,
      total: list.length,
      items: list,
    };
  });

  return {
    id: node.id,
    kind: node.kind,
    title: node.title,
    kicker: kickerOf(node),
    summary: node.summary,
    href: node.href,
    outcomes: node.kind === 'track' ? (track?.outcomes ?? []) : [],
    chapters,
    relations: relationsOf(map, node.id),
    status: statusOf(node, progress),
    action: actionOf(node, chapters, trackProgress),
  };
}

function actionOf(
  node: RoadmapNodeView,
  chapters: DetailChapter[],
  trackProgress: TrackItemsProgress | null,
): NodeDetail['action'] {
  if (node.kind === 'planned' || !node.href) return null;
  const enrolled = trackProgress?.enrolled ?? false;
  if (!enrolled) return { label: 'Bắt đầu học', href: node.href };

  const cont = (next: Pick<NextItem, 'kind' | 'id' | 'title'>) => ({
    label: `Tiếp tục: ${next.title}`,
    href: itemHref(next),
  });
  if (node.kind === 'track') {
    if (trackProgress?.next && !trackProgress.completed) return cont(trackProgress.next);
    return { label: 'Xem lại lộ trình', href: node.href };
  }
  const items = chapters.flatMap((c) => c.items);
  const first = items.find((i) => !i.done);
  if (!first) return { label: 'Xem lại chương', href: node.href };
  if (!items.some((i) => i.done))
    return { label: `Bắt đầu chương: ${first.title}`, href: first.href };
  return cont(first);
}
