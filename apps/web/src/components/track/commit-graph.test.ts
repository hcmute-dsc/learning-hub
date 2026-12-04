import { describe, expect, it } from 'vitest';
import {
  buildCommitGraph,
  buildFinishNode,
  chapterTone,
  trackCertificateCode,
} from './commit-graph';
import type { ItemTone, TrackItem } from './track-items';

function item(kind: TrackItem['kind'], id: string, tone: ItemTone = 'todo'): TrackItem {
  return { kind, id, title: id, href: `/${kind}s/${id}`, tone, statusText: tone };
}

function group(id: string, items: TrackItem[]) {
  const done = items.filter((i) => i.tone === 'done').length;
  return { id, title: `Chương ${id}`, items, done, total: items.length };
}

describe('chapterTone', () => {
  it('folds item tones into one chapter tone', () => {
    expect(chapterTone([item('lesson', 'a', 'done'), item('exercise', 'b', 'done')])).toBe('done');
    expect(chapterTone([item('lesson', 'a', 'done'), item('exercise', 'b', 'todo')])).toBe(
      'active',
    );
    expect(chapterTone([item('lesson', 'a', 'active')])).toBe('active');
    expect(chapterTone([item('exercise', 'a', 'locked'), item('exercise', 'b', 'locked')])).toBe(
      'locked',
    );
    expect(chapterTone([item('lesson', 'a'), item('exercise', 'b', 'locked')])).toBe('todo');
    expect(chapterTone([])).toBe('todo');
  });
});

describe('buildCommitGraph', () => {
  const groups = [
    group('1', [item('lesson', 'l1', 'done'), item('exercise', 'x1', 'active')]),
    group('2', []),
    group('3', [item('lesson', 'l2'), item('exercise', 'x2', 'locked')]),
  ];

  it('numbers chapters and keeps their items in reading order', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.map((c) => [c.number, c.tone, c.done, c.total])).toEqual([
      [1, 'active', 1, 2],
      [2, 'todo', 0, 0],
      [3, 'todo', 0, 2],
    ]);
    expect(graph[2].items.map((r) => r.item.id)).toEqual(['l2', 'x2']);
  });

  it('starts the main lane at the first chapter', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.map((c) => c.lineAbove)).toEqual([false, true, true]);
  });

  it('forks a branch per non-empty chapter and merges it at the next node', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.map((c) => c.fork)).toEqual([true, false, true]);
    expect(graph[0].items.map((r) => [r.branchBelow, r.merge])).toEqual([
      [true, false],
      [false, true],
    ]);
    // The last chapter merges into the finish node, like a final merge commit (#332).
    expect(graph[2].items.map((r) => [r.branchBelow, r.merge])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it('marks only the API "next" item as where the member stands', () => {
    const graph = buildCommitGraph(groups, { kind: 'exercise', id: 'x1' });
    const current = graph.flatMap((c) => c.items).filter((r) => r.current);
    expect(current.map((r) => r.item.id)).toEqual(['x1']);
    // Same id but another kind is a different item.
    const none = buildCommitGraph(groups, { kind: 'lesson', id: 'x1' });
    expect(none.flatMap((c) => c.items).some((r) => r.current)).toBe(false);
  });

  it('marks nothing as current before enrolling', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.flatMap((c) => c.items).some((r) => r.current)).toBe(false);
  });

  it('handles a single chapter and an empty track', () => {
    const [only] = buildCommitGraph([group('1', [item('lesson', 'l1')])], null);
    expect(only).toMatchObject({ lineAbove: false, fork: true });
    expect(only.items[0]).toMatchObject({ branchBelow: false, merge: true });
    expect(buildCommitGraph([], null)).toEqual([]);
  });
});

describe('buildFinishNode', () => {
  const items = [item('lesson', 'a', 'done'), item('exercise', 'b', 'active'), item('lesson', 'c')];

  it('only invites to finish before enrolling, without a count', () => {
    expect(buildFinishNode(items, false, null)).toEqual({
      state: 'preview',
      remaining: 0,
      href: null,
      statusText: 'Học xong để nhận chứng nhận',
    });
  });

  it('is locked and counts every item not done yet', () => {
    expect(buildFinishNode(items, true, null)).toMatchObject({
      state: 'locked',
      remaining: 2,
      href: null,
      statusText: 'Còn 2 bài để nhận chứng nhận',
    });
  });

  it('says so when every item is done but there is no valid certificate', () => {
    const done = [item('lesson', 'a', 'done')];
    expect(buildFinishNode(done, true, null)).toMatchObject({
      state: 'locked',
      remaining: 0,
      statusText: 'Đã học xong · chưa có chứng nhận',
    });
  });

  it('links to the certificate page once earned', () => {
    const code = 'abcdefghijklmnopqrstuvwx';
    expect(buildFinishNode([item('lesson', 'a', 'done')], true, code)).toMatchObject({
      state: 'earned',
      href: `/certificates/${code}`,
    });
  });
});

describe('trackCertificateCode', () => {
  const cert = (slug: string, code: string, status: 'valid' | 'revoked' = 'valid') => ({
    code,
    status,
    track: { slug, title: slug },
  });

  it('picks the valid certificate of this track only', () => {
    expect(trackCertificateCode([cert('sql', 'c1'), cert('git', 'c2')], 'git')).toBe('c2');
    expect(trackCertificateCode([cert('git', 'c1', 'revoked')], 'git')).toBeNull();
    expect(trackCertificateCode([], 'git')).toBeNull();
  });
});
