import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api';
import type { RoadmapEdgeKind, RoadmapView } from '@hub/shared';

/**
 * Positions of "Bản đồ học" as a graph (learning-hub#298), computed by ELK on the server so
 * the page does not jump when it loads. ELK's layered algorithm puts the topics in layers top
 * to bottom, routes the edges with right angles and keeps the number of crossings low.
 * Every coordinate is relative to the top left of the graph.
 *
 * The lanes are not boxes on the graph: lanes depend on each other both ways (a Docker topic
 * needs an Actions one, and the other way round), and a box per lane then forces lines to run
 * back up the page. Each card names its lane instead, and every line runs downwards.
 */

/** Stroke of each kind of line on the graph; the legend draws the same (not a 'use client' file). */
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

const ROOT_OPTIONS: Record<string, string> = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  // keep the order of roadmap.yaml when it does not cost a crossing
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.layered.spacing.nodeNodeBetweenLayers': '56',
  'elk.spacing.nodeNode': '32',
  'elk.spacing.edgeNode': '20',
  'elk.spacing.edgeEdge': '12',
  'elk.padding': '[top=16,left=16,bottom=16,right=16]',
};

const elk = new ELK();

export async function layoutGraph(map: RoadmapView): Promise<GraphLayout> {
  const known = new Set(map.nodes.map((n) => n.id));
  const edges = map.edges
    .filter((e) => known.has(e.from) && known.has(e.to))
    .map((e, i) => ({ ...e, id: `e${i}-${e.from}-${e.to}` }));
  // model order = roadmap.yaml: lane by lane, top to bottom inside a lane
  const lane = new Map(map.lanes.map((l, i) => [l.id, i]));
  const ordered = [...map.nodes].sort(
    (a, b) => (lane.get(a.lane) ?? 1e9) - (lane.get(b.lane) ?? 1e9) || a.row - b.row,
  );

  const graph: ElkNode = {
    id: 'root',
    layoutOptions: ROOT_OPTIONS,
    children: ordered.map((n) => ({ id: n.id, width: CARD.width, height: CARD.height })),
    edges: edges.map((e): ElkExtendedEdge => ({ id: e.id, sources: [e.from], targets: [e.to] })),
  };

  const result = await elk.layout(graph);
  const box = (n: ElkNode): Box => ({
    x: n.x ?? 0,
    y: n.y ?? 0,
    width: n.width ?? 0,
    height: n.height ?? 0,
  });
  const sections = new Map((result.edges ?? []).map((e) => [e.id, e.sections?.[0]]));

  return {
    width: result.width ?? 0,
    height: result.height ?? 0,
    nodes: (result.children ?? []).map((n) => ({ id: n.id, ...box(n) })),
    edges: edges.map((e) => {
      const s = sections.get(e.id);
      return {
        id: e.id,
        from: e.from,
        to: e.to,
        kind: e.kind,
        points: s ? [s.startPoint, ...(s.bendPoints ?? []), s.endPoint] : [],
      };
    }),
  };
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
