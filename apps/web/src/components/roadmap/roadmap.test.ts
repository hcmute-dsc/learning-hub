import { describe, expect, it } from 'vitest';
import type {
  MyRoadmapProgress,
  RoadmapNodeView,
  RoadmapView,
  TrackItemsProgress,
} from '@hub/shared';
import {
  doneCount,
  highlightOf,
  kickerOf,
  laneGroups,
  nodeDetail,
  plannedResourceOf,
  relationsOf,
  statusLabel,
  statusOf,
  trackPrerequisites,
  tracksWithPrerequisites,
  type DetailTrack,
} from './roadmap';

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
    estHours: 8,
    ...extra,
  }) satisfies RoadmapNodeView;

const DOCKER_CH = node('docker-compose', 'devops', 3, {
  kind: 'module',
  title: 'Compose',
  trackSlug: 'docker',
  trackTitle: 'Docker cơ bản',
  moduleSlug: 'compose',
  modulePosition: 2,
  href: '/tracks/docker#module-compose',
  estHours: null,
});

const MAP: RoadmapView = {
  lanes: [
    { id: 'devops', title: 'DevOps', summary: null },
    { id: 'empty', title: 'Trống', summary: null },
    { id: 'data', title: 'Dữ liệu', summary: null },
  ],
  nodes: [
    node('docker', 'devops', 2),
    node('git', 'devops', 0, { kind: 'planned', href: null, trackSlug: null, level: null }),
    node('actions', 'devops', 1),
    DOCKER_CH,
    node('sql', 'data', 1),
  ],
  edges: [
    { from: 'git', to: 'actions', kind: 'prerequisite' },
    { from: 'actions', to: 'docker', kind: 'next' },
    { from: 'git', to: 'sql', kind: 'optional' },
  ],
  rows: 4,
};

describe('laneGroups', () => {
  it('keeps lane order, drops empty lanes and sorts nodes by row', () => {
    expect(laneGroups(MAP).map((g) => [g.lane.id, g.nodes.map((p) => p.node.id)])).toEqual([
      ['devops', ['git', 'actions', 'docker', 'docker-compose']],
      ['data', ['sql']],
    ]);
  });

  it('zigzags the cards left and right of the spine, across lanes', () => {
    const sides = laneGroups(MAP).flatMap((g) => g.nodes.map((p) => p.side));
    expect(sides).toEqual(['left', 'right', 'left', 'right', 'left']);
  });
});

describe('relationsOf and highlightOf', () => {
  it('describes each edge from the point of view of the node', () => {
    expect(relationsOf(MAP, 'git')).toEqual([
      { label: 'Nên học tiếp', kind: 'next', nodes: [{ id: 'actions', title: 'ACTIONS' }] },
      { label: 'Liên quan', kind: 'optional', nodes: [{ id: 'sql', title: 'SQL' }] },
    ]);
    expect(relationsOf(MAP, 'actions')).toEqual([
      { label: 'Cần học trước', kind: 'prerequisite', nodes: [{ id: 'git', title: 'GIT' }] },
      { label: 'Nên học tiếp', kind: 'next', nodes: [{ id: 'docker', title: 'DOCKER' }] },
    ]);
    // the step before through a "next" edge is named too: the layout no longer shows it
    expect(relationsOf(MAP, 'docker')).toEqual([
      { label: 'Nên học trước', kind: 'next', nodes: [{ id: 'actions', title: 'ACTIONS' }] },
    ]);
    expect(relationsOf(MAP, 'docker-compose')).toEqual([]);
  });

  it('lights up the related nodes with their relation, nothing when none is chosen', () => {
    expect([...highlightOf(MAP, 'actions')]).toEqual([
      ['git', 'Cần học trước'],
      ['docker', 'Nên học tiếp'],
    ]);
    expect(highlightOf(MAP, null).size).toBe(0);
  });
});

describe('status helpers', () => {
  const progress: MyRoadmapProgress = {
    nodes: {
      actions: { status: 'in_progress', percent: 42.4, items: { done: 5, total: 12 } },
      sql: { status: 'done', percent: 100, items: { done: 3, total: 3 } },
    },
    current: null,
  };
  const [docker, git, actions, , sql] = MAP.nodes;

  it('has no status for guests and planned topics; not started when the API left it out', () => {
    expect(statusOf(actions, null)).toBeNull();
    expect(statusOf(git, progress)).toBeNull();
    expect(statusOf(docker, progress)?.status).toBe('not_started');
  });

  it('labels each status in words', () => {
    expect(statusLabel(statusOf(actions, progress)!)).toBe('Đang học · 42%');
    expect(statusLabel(statusOf(sql, progress)!)).toBe('Đã xong');
    expect(statusLabel(statusOf(docker, progress)!)).toBe('Chưa bắt đầu');
  });

  it('counts done topics among those with content', () => {
    expect(doneCount(MAP, progress)).toEqual({ done: 1, total: 4 });
  });

  it('writes the kicker for each kind of node', () => {
    expect(kickerOf(docker)).toBe('Cơ bản · ~8 giờ');
    expect(kickerOf(DOCKER_CH)).toBe('Chương 2 · Docker cơ bản');
    expect(kickerOf(git)).toBe('Sắp có');
  });
});

describe('nodeDetail', () => {
  const TRACK: DetailTrack = {
    outcomes: ['Chạy container', 'Viết Dockerfile'],
    modules: [
      {
        slug: 'images',
        title: 'Image',
        lessons: [
          { id: 'l1', title: 'Image là gì', summary: null, estMinutes: 10 },
          { id: 'l2', title: 'Chạy container', summary: null, estMinutes: 10 },
        ],
        exercises: [{ id: 'e1', title: 'Quiz', type: 'quiz', difficulty: 'easy' }],
      },
      {
        slug: 'compose',
        title: 'Compose',
        lessons: [{ id: 'l3', title: 'Compose file', summary: null, estMinutes: 15 }],
        exercises: [],
      },
    ],
  };
  const signedIn: MyRoadmapProgress = { nodes: {}, current: null };
  const enrolled = (extra: Partial<TrackItemsProgress> = {}): TrackItemsProgress => ({
    enrolled: true,
    completed: false,
    lessons: { l1: 'completed' },
    exercises: {},
    next: { kind: 'lesson', id: 'l2', title: 'Chạy container' },
    ...extra,
  });
  const docker = MAP.nodes[0];

  it('lists outcomes and every chapter with its done items for a whole track', () => {
    const d = nodeDetail(MAP, docker, TRACK, signedIn, enrolled());
    expect(d.outcomes).toEqual(['Chạy container', 'Viết Dockerfile']);
    expect(d.chapters.map((c) => [c.position, c.title, c.done, c.total, c.href])).toEqual([
      [1, 'Image', 1, 3, '/tracks/docker#module-images'],
      [2, 'Compose', 0, 1, '/tracks/docker#module-compose'],
    ]);
    expect(d.chapters[0].items[0]).toMatchObject({
      title: 'Image là gì',
      href: '/lessons/l1',
      done: true,
    });
    expect(d.relations.map((r) => r.label)).toEqual(['Nên học trước']);
  });

  it('offers "Tiếp tục" to an enrolled member, "Bắt đầu học" otherwise', () => {
    expect(nodeDetail(MAP, docker, TRACK, signedIn, enrolled()).action).toEqual({
      label: 'Tiếp tục “Chạy container”',
      href: '/lessons/l2',
    });
    expect(nodeDetail(MAP, docker, TRACK, signedIn, null).action).toEqual({
      label: 'Bắt đầu học',
      href: '/tracks/docker',
    });
    expect(nodeDetail(MAP, docker, TRACK, null, null).action?.label).toBe('Bắt đầu học');
    expect(
      nodeDetail(MAP, docker, TRACK, signedIn, enrolled({ completed: true, next: null })).action,
    ).toEqual({ label: 'Xem lại lộ trình', href: '/tracks/docker' });
  });

  it('shows only its own chapter for a chapter node, and its first open item', () => {
    const d = nodeDetail(MAP, DOCKER_CH, TRACK, signedIn, enrolled());
    expect(d.outcomes).toEqual([]);
    expect(d.chapters.map((c) => c.slug)).toEqual(['compose']);
    expect(d.action).toEqual({ label: 'Bắt đầu chương “Compose file”', href: '/lessons/l3' });
    const done = enrolled({ lessons: { l3: 'completed' } });
    expect(nodeDetail(MAP, DOCKER_CH, TRACK, signedIn, done).action).toEqual({
      label: 'Xem lại chương',
      href: '/tracks/docker#module-compose',
    });
  });

  it('hides item statuses from guests and gives a planned topic no chapters or action', () => {
    const guest = nodeDetail(MAP, docker, TRACK, null, null);
    expect(guest.chapters[0].items.every((i) => i.statusText === null && !i.done)).toBe(true);
    const planned = nodeDetail(MAP, MAP.nodes[1], null, signedIn, null);
    expect(planned).toMatchObject({ chapters: [], outcomes: [], action: null, status: null });
  });
});

describe('plannedResourceOf & trackPrerequisites (#243, #248, #266)', () => {
  it('resolves externalUrl or Git fallback only for planned nodes', () => {
    expect(
      plannedResourceOf({
        id: 'git-github',
        kind: 'planned',
        title: 'Git và GitHub',
        externalUrl: null,
      }),
    ).toMatchObject({ label: 'Học tạm ở đây', href: expect.stringMatching(/^https:\/\//) });
    expect(
      plannedResourceOf({
        id: 'custom',
        kind: 'planned',
        title: 'Rust',
        externalUrl: 'https://doc.rust-lang.org/book/',
      }),
    ).toEqual({ label: 'Học tạm ở đây', href: 'https://doc.rust-lang.org/book/' });
    expect(
      plannedResourceOf({ id: 'rust', kind: 'planned', title: 'Rust', externalUrl: null }),
    ).toBeNull();
    expect(
      plannedResourceOf({ id: 'git', kind: 'track', title: 'Git', externalUrl: 'https://x.io' }),
    ).toBeNull();
  });

  it('computes incoming prerequisites with member percent and #node-<id> anchor', () => {
    const mapWithPrereq: RoadmapView = {
      ...MAP,
      edges: [{ from: 'docker', to: 'sql', kind: 'prerequisite' }],
    };
    const guest = trackPrerequisites(mapWithPrereq, 'sql', null);
    expect(guest.roadmapHref).toBe('/roadmap#node-sql');
    expect(guest.unmet).toBe(false);
    expect(guest.items[0]).toMatchObject({ id: 'docker', percent: null, done: null });

    const inProg = trackPrerequisites(mapWithPrereq, 'sql', {
      nodes: { docker: { status: 'in_progress', percent: 35, items: { done: 3, total: 10 } } },
      current: null,
    });
    expect(inProg.unmet).toBe(true);
    expect(inProg.items[0]).toMatchObject({ id: 'docker', percent: 35, done: false });

    const met = trackPrerequisites(mapWithPrereq, 'sql', {
      nodes: { docker: { status: 'done', percent: 100, items: { done: 10, total: 10 } } },
      current: null,
    });
    expect(met.unmet).toBe(false);
    expect(met.items[0]).toMatchObject({ id: 'docker', percent: 100, done: true });

    expect([...tracksWithPrerequisites(mapWithPrereq)]).toEqual(['sql']);
  });
});
