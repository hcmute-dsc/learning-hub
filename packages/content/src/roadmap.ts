import { parse as parseYaml, YAMLParseError } from 'yaml';
import { z } from 'zod';
import type { ContentIssue, TrackNode } from './types';

/**
 * The learning map, "Bản đồ học" (CONTENT-SPECIFICATION §3.11, learning-hub#187).
 *
 * `roadmap.yaml` sits at the root of the registry (learning-hub-content), next to
 * `tracks.yaml`, because it relates tracks that live in different repos. It says which
 * topics are on the map (a whole track, one chapter of a track, or a topic with no track
 * yet), in which lane, and how they relate. The site only draws what this file says, so
 * adding, splitting or renaming a track is a change to this file, never to code.
 *
 * Besides the file:
 * - `prerequisites:` of a track.yaml becomes a `prerequisite` edge between the two tracks;
 * - an active track that is on no node is added to the lane `other` at the end, so a new
 *   track is never missing from the map. Without the file every track lands there.
 */
export const ROADMAP_FILE = 'roadmap.yaml';

/** Lane that takes the tracks the file does not place. The file may define it to name it. */
export const OTHER_LANE = 'other';

export const ROADMAP_EDGE_KINDS = ['prerequisite', 'next', 'optional'] as const;
export type RoadmapEdgeKind = (typeof ROADMAP_EDGE_KINDS)[number];

const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id must be kebab-case (a-z, 0-9, -)')
  .max(80);
const slug = id;

const laneSchema = z
  .object({
    id,
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(300).optional(),
  })
  .strict();

const nodeSchema = z
  .object({
    id,
    lane: id,
    /** shown instead of the track or chapter title; required for a `planned` topic */
    title: z.string().min(1).max(80).optional(),
    summary: z.string().min(1).max(300).optional(),
    track: slug.optional(),
    /** slug of a module (module.yaml `slug`) of `track`: the node is that chapter */
    module: slug.optional(),
    /** a topic with no track yet: drawn as "Sắp có", without a link */
    planned: z.boolean().default(false),
    /** optional HTTPS learning resource for a planned topic (learning-hub#243) */
    externalUrl: z
      .string()
      .url()
      .refine((u) => u.startsWith('https://'), 'externalUrl must use https://')
      .optional(),
  })
  .strict();

const edgeSchema = z
  .object({
    from: id,
    to: id,
    kind: z.enum(ROADMAP_EDGE_KINDS),
  })
  .strict();

export const roadmapFileSchema = z
  .object({
    lanes: z.array(laneSchema).min(1).max(12),
    nodes: z.array(nodeSchema).max(200),
    edges: z.array(edgeSchema).max(400).default([]),
  })
  .strict();
export type RoadmapFile = z.infer<typeof roadmapFileSchema>;

export interface RoadmapLane {
  id: string;
  title: string;
  summary: string | null;
}

export interface RoadmapNode {
  id: string;
  lane: string;
  /** null: use the track's or chapter's title */
  title: string | null;
  summary: string | null;
  track: string | null;
  module: string | null;
  planned: boolean;
  /** optional external resource shown on planned topics while the Hub track is not ready */
  externalUrl?: string | null;
  /** 0-based row on the map: after every node it comes from, after the node above in its lane */
  row: number;
}

export interface RoadmapEdge {
  from: string;
  to: string;
  kind: RoadmapEdgeKind;
}

/** The map as stored with a content version (content_versions.roadmap). */
export interface Roadmap {
  lanes: RoadmapLane[];
  nodes: RoadmapNode[];
  edges: RoadmapEdge[];
}

export interface RoadmapResult {
  /** null when there are issues */
  roadmap: Roadmap | null;
  issues: ContentIssue[];
}

const OTHER_TITLE = { withFile: 'Lộ trình khác', withoutFile: 'Các lộ trình' };

/**
 * Check `roadmap.yaml` (or null when the repo has none) against the parsed tracks and
 * resolve it: unplaced tracks added, track prerequisites turned into edges, rows computed.
 */
export function buildRoadmap(text: string | null, tracks: readonly TrackNode[]): RoadmapResult {
  const issues: ContentIssue[] = [];
  const issue = (message: string, path = ROADMAP_FILE) => issues.push({ path, message });

  const file = text === null ? emptyFile() : readFile(text, issue);
  if (!file) return { roadmap: null, issues };

  const bySlug = new Map(tracks.map((t) => [t.slug, t]));
  const lanes: RoadmapLane[] = file.lanes.map((l) => ({
    id: l.id,
    title: l.title,
    summary: l.summary ?? null,
  }));
  const laneIds = new Set<string>();
  for (const lane of lanes) {
    if (laneIds.has(lane.id)) issue(`lane "${lane.id}" is listed twice`);
    laneIds.add(lane.id);
  }

  const nodes: RoadmapNode[] = [];
  const nodeIds = new Set<string>();
  /** track slug → id of the node that stands for the whole track */
  const trackNode = new Map<string, string>();
  const placed = new Set<string>();
  for (const n of file.nodes) {
    const at = `node "${n.id}"`;
    if (nodeIds.has(n.id)) issue(`${at} is listed twice`);
    nodeIds.add(n.id);
    if (!laneIds.has(n.lane)) issue(`${at}: lane "${n.lane}" is not in lanes`);
    if (n.planned) {
      if (n.track || n.module) issue(`${at}: a planned topic has no track or module yet`);
      if (!n.title) issue(`${at}: a planned topic needs a title`);
    } else if (!n.track) {
      issue(`${at}: give a track, or set planned: true for a topic with no track yet`);
    } else {
      const track = bySlug.get(n.track);
      if (!track) {
        issue(`${at}: track "${n.track}" is not in the registry`);
      } else if (n.module) {
        if (!track.modules.some((m) => m.slug === n.module)) {
          issue(`${at}: track "${n.track}" has no module with slug "${n.module}"`);
        }
      } else if (trackNode.has(n.track)) {
        issue(`${at}: track "${n.track}" already has node "${trackNode.get(n.track)}"`);
      } else {
        trackNode.set(n.track, n.id);
      }
      placed.add(n.track);
    }
    if (n.module && !n.track) issue(`${at}: module needs a track`);
    nodes.push({
      id: n.id,
      lane: n.lane,
      title: n.title ?? null,
      summary: n.summary ?? null,
      track: n.track ?? null,
      module: n.module ?? null,
      planned: n.planned,
      ...(n.externalUrl ? { externalUrl: n.externalUrl } : {}),
      row: 0,
    });
  }

  // Active tracks the file does not place: lane `other`, in catalog order.
  const unplaced = [...tracks]
    .filter((t) => t.status === 'active' && !placed.has(t.slug))
    .sort((a, b) => a.position - b.position || a.slug.localeCompare(b.slug));
  for (const t of unplaced) {
    // A track slug may already be a node id; the auto node then gets a prefix.
    const nodeId = nodeIds.has(t.slug) ? `track-${t.slug}` : t.slug;
    nodeIds.add(nodeId);
    trackNode.set(t.slug, nodeId);
    nodes.push({
      id: nodeId,
      lane: OTHER_LANE,
      title: null,
      summary: null,
      track: t.slug,
      module: null,
      planned: false,
      row: 0,
    });
  }
  if (unplaced.length && !laneIds.has(OTHER_LANE)) {
    lanes.push({
      id: OTHER_LANE,
      title: text === null ? OTHER_TITLE.withoutFile : OTHER_TITLE.withFile,
      summary: null,
    });
  }

  const edges: RoadmapEdge[] = [];
  const pairs = new Set<string>();
  for (const e of file.edges) {
    const at = `edge ${e.from} → ${e.to}`;
    if (!nodeIds.has(e.from)) issue(`${at}: no node "${e.from}"`);
    if (!nodeIds.has(e.to)) issue(`${at}: no node "${e.to}"`);
    if (e.from === e.to) issue(`${at}: a node cannot lead to itself`);
    const key = pairKey(e.from, e.to);
    if (pairs.has(key)) issue(`${at}: these two nodes are already linked`);
    pairs.add(key);
    edges.push({ from: e.from, to: e.to, kind: e.kind });
  }

  // `prerequisites:` of track.yaml: an edge between the two whole-track nodes.
  for (const t of tracks) {
    for (const before of t.prerequisites) {
      if (before === t.slug || !bySlug.has(before)) {
        issue(`prerequisites: "${before}" is not another track in the registry`, t.sourcePath);
        continue;
      }
      const from = trackNode.get(before);
      const to = trackNode.get(t.slug);
      if (!from || !to || pairs.has(pairKey(from, to))) continue;
      pairs.add(pairKey(from, to));
      edges.push({ from, to, kind: 'prerequisite' });
    }
  }

  if (issues.length) return { roadmap: null, issues };
  const cycle = findCycle(nodes, edges);
  if (cycle) {
    issue(`edges form a loop: ${cycle.join(' → ')}. The map must read in one direction.`);
    return { roadmap: null, issues };
  }
  assignRows(nodes, edges);
  return { roadmap: { lanes, nodes, edges }, issues };
}

function emptyFile(): RoadmapFile {
  return { lanes: [], nodes: [], edges: [] };
}

function readFile(text: string, issue: (message: string) => void): RoadmapFile | null {
  let raw: unknown;
  try {
    raw = parseYaml(text);
  } catch (e) {
    const line = e instanceof YAMLParseError && e.linePos ? ` (line ${e.linePos[0].line})` : '';
    issue(`invalid YAML${line}: ${String((e as Error).message).split('\n')[0]}`);
    return null;
  }
  const result = roadmapFileSchema.safeParse(raw);
  if (!result.success) {
    for (const i of result.error.issues) issue(`${i.path.join('.') || '(root)'}: ${i.message}`);
    return null;
  }
  return result.data;
}

/** Two nodes are linked at most once, whatever the direction. */
function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** A loop in the edges as node ids (first id repeated at the end), or null. */
export function findCycle(
  nodes: readonly Pick<RoadmapNode, 'id'>[],
  edges: readonly Pick<RoadmapEdge, 'from' | 'to'>[],
): string[] | null {
  const out = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) out.get(e.from)?.push(e.to);
  const state = new Map<string, 'open' | 'done'>();
  const path: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'open') return [...path.slice(path.indexOf(id)), id];
    state.set(id, 'open');
    path.push(id);
    for (const next of out.get(id) ?? []) {
      const found = visit(next);
      if (found) return found;
    }
    path.pop();
    state.set(id, 'done');
    return null;
  };
  for (const n of nodes) {
    const found = visit(n.id);
    if (found) return found;
  }
  return null;
}

/**
 * Rows for a layered layout (no graph library). Nodes are taken in a topological order
 * that keeps file order where the edges allow it; each node then sits on the first row
 * below every node with an edge into it and below the node before it in its lane, so a lane
 * never puts two nodes on one row and a lane reads in file order. Edges must be acyclic
 * (findCycle).
 */
export function assignRows(
  nodes: RoadmapNode[],
  edges: readonly Pick<RoadmapEdge, 'from' | 'to'>[],
): void {
  const incoming = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) incoming.get(e.to)?.push(e.from);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const placed = new Set<string>();
  const lastInLane = new Map<string, number>();
  while (placed.size < nodes.length) {
    // the first node in file order whose incoming nodes are all placed
    const next = nodes.find(
      (n) => !placed.has(n.id) && incoming.get(n.id)!.every((from) => placed.has(from)),
    );
    if (!next) throw new Error('assignRows: edges form a loop');
    let row = (lastInLane.get(next.lane) ?? -1) + 1;
    for (const from of incoming.get(next.id)!) row = Math.max(row, byId.get(from)!.row + 1);
    next.row = row;
    lastInLane.set(next.lane, row);
    placed.add(next.id);
  }
}
