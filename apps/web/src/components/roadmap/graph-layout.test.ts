import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RoadmapNodeView, RoadmapView } from '@hub/shared';
import { layoutGraph } from './graph-layout';
import { CARD, edgePath, type Box } from './graph-shape';

const node = (id: string, lane: string, row: number): RoadmapNodeView => ({
  id,
  lane,
  row,
  kind: 'track',
  title: id,
  summary: null,
  trackSlug: id,
  trackTitle: null,
  moduleSlug: null,
  modulePosition: null,
  href: `/tracks/${id}`,
  level: 'beginner',
  estHours: 8,
});

const MAP: RoadmapView = {
  lanes: [
    { id: 'git', title: 'Git', summary: null },
    { id: 'empty', title: 'Trống', summary: null },
    { id: 'docker', title: 'Docker', summary: null },
  ],
  nodes: [
    node('git', 'git', 0),
    node('actions', 'git', 1),
    node('docker', 'docker', 1),
    node('docker-adv', 'docker', 2),
    node('combo', 'docker', 3),
  ],
  edges: [
    { from: 'git', to: 'actions', kind: 'prerequisite' },
    { from: 'docker', to: 'docker-adv', kind: 'next' },
    { from: 'actions', to: 'combo', kind: 'prerequisite' },
    { from: 'docker', to: 'combo', kind: 'prerequisite' },
    { from: 'git', to: 'docker', kind: 'optional' },
    { from: 'git', to: 'gone', kind: 'next' },
  ],
  rows: 4,
};

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('layoutGraph', async () => {
  const layout = await layoutGraph(MAP);

  it('places every topic once, at the card size, inside the graph', () => {
    expect(layout.nodes.map((n) => n.id).sort()).toEqual(
      ['actions', 'combo', 'docker', 'docker-adv', 'git'].sort(),
    );
    const graph = { x: 0, y: 0, width: layout.width, height: layout.height };
    for (const n of layout.nodes) {
      expect([n.width, n.height]).toEqual([CARD.width, CARD.height]);
      expect(inside(n, graph), n.id).toBe(true);
    }
  });

  it('never puts two cards on top of each other', () => {
    const pairs = layout.nodes.flatMap((a, i) => layout.nodes.slice(i + 1).map((b) => [a, b]));
    for (const [a, b] of pairs) expect(overlap(a, b), `${a.id} ${b.id}`).toBe(false);
  });

  it('runs every line downwards, also between lanes that depend on each other both ways', () => {
    // docker lane -> combo lane (docker > combo) and git lane -> docker lane (git > docker):
    // with one box per lane, one of these had to run back up the page
    for (const e of layout.edges) {
      expect(e.points.at(-1)!.y, e.id).toBeGreaterThan(e.points[0].y);
    }
  });

  it('routes every edge between known topics from its source card to its target card', () => {
    expect(layout.edges.map((e) => `${e.from}>${e.to}`)).toEqual([
      'git>actions',
      'docker>docker-adv',
      'actions>combo',
      'docker>combo',
      'git>docker',
    ]);
    const card = new Map(layout.nodes.map((n) => [n.id, n]));
    const near = (p: { x: number; y: number }, b: Box) =>
      p.x >= b.x - 1 && p.x <= b.x + b.width + 1 && p.y >= b.y - 1 && p.y <= b.y + b.height + 1;
    for (const e of layout.edges) {
      expect(e.points.length).toBeGreaterThanOrEqual(2);
      expect(near(e.points[0], card.get(e.from)!), `${e.id} start`).toBe(true);
      expect(near(e.points.at(-1)!, card.get(e.to)!), `${e.id} end`).toBe(true);
    }
  });

  it('puts a prerequisite above the topic that needs it', () => {
    const y = new Map(layout.nodes.map((n) => [n.id, n.y]));
    expect(y.get('git')!).toBeLessThan(y.get('actions')!);
    expect(y.get('actions')!).toBeLessThan(y.get('combo')!);
  });
});

describe('edgePath', () => {
  it('draws straight segments and rounds each bend', () => {
    expect(edgePath([])).toBe('');
    expect(
      edgePath([
        { x: 0, y: 0 },
        { x: 0, y: 40 },
        { x: 40, y: 40 },
      ]),
    ).toBe('M 0 0 L 0 30 Q 0 40 10 40 L 40 40');
  });
});

describe('graph-layout.ts stays on the server', () => {
  it('is never imported for its values by a client component (ELK is a large bundle)', () => {
    const src = join(__dirname, '..', '..');
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? files(join(dir, e.name))
          : /\.tsx?$/.test(e.name)
            ? [join(dir, e.name)]
            : [],
      );
    const offenders = files(src).filter((path) => {
      const text = readFileSync(path, 'utf8');
      return (
        /^\s*['"]use client['"]/.test(text) &&
        /^import\s+(?!type\b)[^;]*from\s+['"][^'"]*graph-layout['"]/m.test(text)
      );
    });
    expect(offenders).toEqual([]);
  });
});
