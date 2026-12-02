import type { NextItem, ProgressCount } from './learning';
import type { TrackLevel } from './index';

/**
 * "Bản đồ học" (learning-hub#187, CONTENT-SPECIFICATION §3.11): the map of topics across
 * every track, from `roadmap.yaml` in the registry and the published catalog.
 */

/** prerequisite = cần học trước, next = nên học tiếp, optional = liên quan (tuỳ chọn) */
export type RoadmapEdgeKind = 'prerequisite' | 'next' | 'optional';

export interface RoadmapLaneView {
  id: string;
  title: string;
  summary: string | null;
}

export interface RoadmapNodeView {
  id: string;
  lane: string;
  /** 0-based row; two nodes of one lane never share a row */
  row: number;
  /**
   * track = a whole track; module = one chapter of a track; planned = a topic with no
   * published content (not written yet, or its track/chapter is archived): no link.
   */
  kind: 'track' | 'module' | 'planned';
  title: string;
  /** inline Markdown (InlineMarkdown), null when there is none */
  summary: string | null;
  trackSlug: string | null;
  /** title of the track a chapter node belongs to */
  trackTitle: string | null;
  moduleSlug: string | null;
  /** 1-based chapter number in its track */
  modulePosition: number | null;
  /** site path to open: the track page, or its chapter on the track page; null for planned */
  href: string | null;
  /** optional external study link shown on planned topics (learning-hub#243) */
  externalUrl?: string | null;
  level: TrackLevel | null;
  /** track nodes only */
  estHours: number | null;
}

export interface RoadmapEdgeView {
  from: string;
  to: string;
  kind: RoadmapEdgeKind;
}

/** GET /api/v1/roadmap → { data: RoadmapView } (public). Empty when nothing is published. */
export interface RoadmapView {
  lanes: RoadmapLaneView[];
  nodes: RoadmapNodeView[];
  edges: RoadmapEdgeView[];
  /** number of rows (max row + 1), 0 when empty */
  rows: number;
}

export type RoadmapNodeStatus = 'done' | 'in_progress' | 'not_started';

export interface RoadmapNodeProgress {
  status: RoadmapNodeStatus;
  /** 0–100, 100 only when done */
  percent: number;
  /** lessons + exercises of the node */
  items: ProgressCount;
}

/**
 * GET /api/v1/me/roadmap → { data: MyRoadmapProgress } (signed in). Planned nodes and nodes
 * of tracks the member is not enrolled in are left out of `nodes` (= not started).
 */
export interface MyRoadmapProgress {
  nodes: Record<string, RoadmapNodeProgress>;
  /** "Bạn đang ở": the track node of the member's most recent active enrollment */
  current: { nodeId: string; next: NextItem | null } | null;
}
