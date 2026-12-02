import { describe, expect, it } from 'vitest';
import type { MyRoadmapProgress, RoadmapNodeView, RoadmapView } from '@hub/shared';
import { doneCount, edgePath, laneGroups, relationsOf, statusLabel, statusOf } from './roadmap';

const node = (id: string, lane: string, row: number, extra: Partial<RoadmapNodeView> = {}) =>
  ({
    id,
    lane,
    row,
    kind: 'track',
    title: id.toUpperCase(),
    summary: null,
    trackSlug: id,
    trackTitle: null,
    moduleSlug: null,
    modulePosition: null,
    href: `/tracks/${id}`,
    level: 'beginner',
    estHours: null,
    ...extra,
  }) satisfies RoadmapNodeView;

const MAP: RoadmapView = {
  lanes: [
    { id: 'devops', title: 'DevOps', summary: null },
    { id: 'empty', title: 'Trống', summary: null },
    { id: 'data', title: 'Dữ liệu', summary: null },
  ],
  nodes: [
    node('docker', 'devops', 2),
    node('git', 'devops', 0, { kind: 'planned', href: null, trackSlug: null }),
    node('actions', 'devops', 1),
    node('sql', 'data', 1),
  ],
  edges: [
    { from: 'git', to: 'actions', kind: 'prerequisite' },
    { from: 'actions', to: 'docker', kind: 'next' },
    { from: 'git', to: 'sql', kind: 'optional' },
  ],
  rows: 3,
};

describe('laneGroups', () => {
  it('keeps lane order, drops empty lanes, numbers columns and sorts nodes by row', () => {
    const groups = laneGroups(MAP);
    expect(groups.map((g) => [g.lane.id, g.column, g.nodes.map((n) => n.id)])).toEqual([
      ['devops', 1, ['git', 'actions', 'docker']],
      ['data', 2, ['sql']],
    ]);
  });
});

describe('relationsOf', () => {
  it('writes every drawn line as words', () => {
    expect(relationsOf(MAP, 'git')).toEqual([
      { label: 'Nên học tiếp', kind: 'next', nodes: [{ id: 'actions', title: 'ACTIONS' }] },
      { label: 'Liên quan', kind: 'optional', nodes: [{ id: 'sql', title: 'SQL' }] },
    ]);
    expect(relationsOf(MAP, 'actions')).toEqual([
      { label: 'Cần học trước', kind: 'prerequisite', nodes: [{ id: 'git', title: 'GIT' }] },
      { label: 'Nên học tiếp', kind: 'next', nodes: [{ id: 'docker', title: 'DOCKER' }] },
    ]);
    // the step before through a "next" edge is already the node above it
    expect(relationsOf(MAP, 'docker')).toEqual([]);
    expect(relationsOf(MAP, 'sql')).toEqual([
      { label: 'Liên quan', kind: 'optional', nodes: [{ id: 'git', title: 'GIT' }] },
    ]);
  });
});

describe('statusOf and statusLabel', () => {
  const progress: MyRoadmapProgress = {
    nodes: {
      actions: { status: 'in_progress', percent: 42.4, items: { done: 5, total: 12 } },
      sql: { status: 'done', percent: 100, items: { done: 3, total: 3 } },
    },
    current: null,
  };

  it('has no status for guests and planned topics; not started when the API left it out', () => {
    expect(statusOf(MAP.nodes[2], null)).toBeNull();
    expect(statusOf(MAP.nodes[1], progress)).toBeNull();
    expect(statusOf(MAP.nodes[0], progress)?.status).toBe('not_started');
  });

  it('labels each status in words', () => {
    expect(statusLabel(statusOf(MAP.nodes[2], progress)!)).toBe('Đang học · 42%');
    expect(statusLabel(statusOf(MAP.nodes[3], progress)!)).toBe('Đã xong');
    expect(statusLabel(statusOf(MAP.nodes[0], progress)!)).toBe('Chưa bắt đầu');
  });

  it('counts done topics among those with content', () => {
    expect(doneCount(MAP, progress)).toEqual({ done: 1, total: 3 });
  });
});

describe('edgePath', () => {
  it('draws an S-curve from the bottom of one card to the top of a lower one', () => {
    expect(
      edgePath({ x: 0, y: 0, width: 100, height: 50 }, { x: 200, y: 150, width: 100, height: 50 }),
    ).toBe('M 50 50 C 50 100, 250 100, 250 150');
  });

  it('joins facing sides when the cards overlap vertically', () => {
    expect(
      edgePath({ x: 0, y: 0, width: 100, height: 50 }, { x: 200, y: 20, width: 100, height: 50 }),
    ).toBe('M 100 25 C 150 25, 150 45, 200 45');
    expect(
      edgePath({ x: 200, y: 0, width: 100, height: 50 }, { x: 0, y: 20, width: 100, height: 50 }),
    ).toBe('M 200 25 C 150 25, 150 45, 100 45');
  });
});
