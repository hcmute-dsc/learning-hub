import { describe, expect, it } from 'vitest';
import { buildCommitGraph, chapterTone } from './commit-graph';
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

  it('runs the main lane from the first chapter to the last, and no further', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.map((c) => [c.lineAbove, c.lineBelow])).toEqual([
      [false, true],
      [true, true],
      [true, false],
    ]);
    expect(graph[0].items.every((r) => r.mainThrough)).toBe(true);
    expect(graph[2].items.some((r) => r.mainThrough)).toBe(false);
  });

  it('forks a branch per non-empty chapter and merges it at the next chapter', () => {
    const graph = buildCommitGraph(groups, null);
    expect(graph.map((c) => c.fork)).toEqual([true, false, true]);
    expect(graph[0].items.map((r) => [r.branchBelow, r.merge])).toEqual([
      [true, false],
      [false, true],
    ]);
    // The last chapter has nothing to merge into: its branch just ends.
    expect(graph[2].items.map((r) => [r.branchBelow, r.merge])).toEqual([
      [true, false],
      [false, false],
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
    expect(only).toMatchObject({ lineAbove: false, lineBelow: false, fork: true });
    expect(only.items[0]).toMatchObject({ branchBelow: false, merge: false, mainThrough: false });
    expect(buildCommitGraph([], null)).toEqual([]);
  });
});
