import type {
  MyRoadmapProgress,
  RoadmapEdgeKind,
  RoadmapLaneView,
  RoadmapNodeProgress,
  RoadmapNodeView,
  RoadmapView,
} from '@hub/shared';

/**
 * "Bản đồ học" (learning-hub#187). Pure helpers for the /roadmap page, tested in
 * roadmap.test.ts. The API already computed each node's lane and row; the page only groups,
 * labels and draws them.
 */

export interface LaneGroup {
  lane: RoadmapLaneView;
  /** 1-based grid column on wide screens */
  column: number;
  /** in row order, top to bottom */
  nodes: RoadmapNodeView[];
}

/** Lanes in file order, each with its nodes top to bottom. Lanes without nodes are left out. */
export function laneGroups(map: RoadmapView): LaneGroup[] {
  return map.lanes
    .map((lane) => ({
      lane,
      nodes: map.nodes.filter((n) => n.lane === lane.id).sort((a, b) => a.row - b.row),
    }))
    .filter((g) => g.nodes.length > 0)
    .map((g, index) => ({ ...g, column: index + 1 }));
}

export interface Relation {
  /** how the sentence starts, e.g. "Cần học trước" */
  label: string;
  kind: RoadmapEdgeKind;
  nodes: { id: string; title: string }[];
}

const RELATION_LABEL = {
  before: 'Cần học trước',
  next: 'Nên học tiếp',
  related: 'Liên quan',
} as const;

/**
 * The relations of one node, as words: the drawn lines are hidden from screen readers and
 * from phones, so every line also exists as text (a11y, learning-hub#187).
 * - prerequisite edges into the node → "Cần học trước"
 * - next and prerequisite edges out of it → "Nên học tiếp"
 * - optional edges either way → "Liên quan"
 * Coming *from* a "next" edge is left out: that is the previous step, already above.
 */
export function relationsOf(map: RoadmapView, nodeId: string): Relation[] {
  const title = new Map(map.nodes.map((n) => [n.id, n.title]));
  const ref = (id: string) => ({ id, title: title.get(id) ?? id });
  const before: string[] = [];
  const next: string[] = [];
  const related: string[] = [];
  for (const e of map.edges) {
    if (e.kind === 'optional') {
      if (e.to === nodeId) related.push(e.from);
      if (e.from === nodeId) related.push(e.to);
    } else if (e.from === nodeId) {
      next.push(e.to);
    } else if (e.to === nodeId && e.kind === 'prerequisite') {
      before.push(e.from);
    }
  }
  const out: Relation[] = [];
  if (before.length)
    out.push({ label: RELATION_LABEL.before, kind: 'prerequisite', nodes: before.map(ref) });
  if (next.length) out.push({ label: RELATION_LABEL.next, kind: 'next', nodes: next.map(ref) });
  if (related.length)
    out.push({ label: RELATION_LABEL.related, kind: 'optional', nodes: related.map(ref) });
  return out;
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

/** "Bạn đã xong 2/7 chủ đề" over every node that has content. */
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

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * SVG path of one line between two cards on wide screens: from the bottom middle of `from`
 * to the top middle of `to`, an S-curve when they are in different columns. When `to` is
 * not below `from` (a lane pushed it level), the line joins the facing sides instead.
 */
export function edgePath(from: Box, to: Box): string {
  const fromX = from.x + from.width / 2;
  const toX = to.x + to.width / 2;
  const fromBottom = from.y + from.height;
  if (to.y >= fromBottom) {
    const midY = (fromBottom + to.y) / 2;
    return `M ${r(fromX)} ${r(fromBottom)} C ${r(fromX)} ${r(midY)}, ${r(toX)} ${r(midY)}, ${r(toX)} ${r(to.y)}`;
  }
  const leftToRight = toX >= fromX;
  const startX = leftToRight ? from.x + from.width : from.x;
  const endX = leftToRight ? to.x : to.x + to.width;
  const startY = from.y + from.height / 2;
  const endY = to.y + to.height / 2;
  const midX = (startX + endX) / 2;
  return `M ${r(startX)} ${r(startY)} C ${r(midX)} ${r(startY)}, ${r(midX)} ${r(endY)}, ${r(endX)} ${r(endY)}`;
}

const r = (n: number) => Math.round(n * 10) / 10;
