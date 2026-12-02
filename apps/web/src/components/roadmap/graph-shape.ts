import type { RoadmapEdgeKind } from '@hub/shared';

/**
 * Shapes of the "Bản đồ học" graph (learning-hub#298), shared by the server layout
 * (graph-layout.ts, which runs ELK) and the client drawing (RoadmapGraph.tsx). Kept apart
 * from graph-layout.ts so the browser never downloads ELK.
 */

/** Stroke of each kind of line on the graph; the legend (a server component) draws the same. */
export const EDGE_STYLE: Record<RoadmapEdgeKind, { line: string; head: string; dash?: string }> = {
  prerequisite: { line: 'stroke-brand-500', head: 'fill-brand-500' },
  next: { line: 'stroke-[var(--muted)]', head: 'fill-[var(--muted)]' },
  optional: { line: 'stroke-[var(--muted)]', head: 'fill-[var(--muted)]', dash: '6 6' },
};

/** Size of one topic card on the graph. Cards show the lane, a kicker, a two-line title and the status. */
export const CARD = { width: 232, height: 116 } as const;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface GraphLayout {
  width: number;
  height: number;
  nodes: (Box & { id: string })[];
  edges: { id: string; from: string; to: string; kind: RoadmapEdgeKind; points: Point[] }[];
}

/**
 * SVG path through the points of an edge, with rounded corners so the bends read as one
 * line rather than a staircase.
 */
export function edgePath(points: Point[], radius = 10): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const r = Math.min(radius, dist(a, b) / 2, dist(b, c) / 2);
    const p1 = towards(b, a, r);
    const p2 = towards(b, c, r);
    d += ` L ${p1.x} ${p1.y} Q ${b.x} ${b.y} ${p2.x} ${p2.y}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

function towards(from: Point, to: Point, length: number): Point {
  const d = dist(from, to) || 1;
  return { x: from.x + ((to.x - from.x) * length) / d, y: from.y + ((to.y - from.y) * length) / d };
}
