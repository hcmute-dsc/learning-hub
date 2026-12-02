import { describe, expect, it } from 'vitest';
import {
  countByKind,
  countTones,
  exerciseTone,
  firstTrackItem,
  groupTrackItemsByModule,
  lessonTone,
  listTrackItems,
} from './track-items';

const modules = [
  {
    id: 'm1',
    slug: 'm1',
    title: 'Chương 1',
    lessons: [
      { id: 'l1', title: 'Giới thiệu' },
      { id: 'l2', title: 'SELECT' },
    ],
    exercises: [{ id: 'x1', title: 'Truy vấn đầu tiên' }],
  },
  {
    id: 'm2',
    slug: 'm2',
    title: 'Chương 2',
    lessons: [{ id: 'l3', title: 'JOIN' }],
    exercises: [{ id: 'x2', title: 'Ghép bảng' }],
  },
] as never;

describe('lessonTone / exerciseTone', () => {
  it('folds lesson statuses into tones', () => {
    expect(lessonTone('completed')).toBe('done');
    expect(lessonTone('in_progress')).toBe('active');
    expect(lessonTone('not_started')).toBe('todo');
  });

  it('treats every started-but-not-done exercise state as active', () => {
    for (const state of ['attempted', 'testing', 'in_review', 'needs_changes'] as const) {
      expect(exerciseTone(state)).toBe('active');
    }
    expect(exerciseTone('completed')).toBe('done');
    expect(exerciseTone('locked')).toBe('locked');
    expect(exerciseTone('not_started')).toBe('todo');
  });
});

describe('listTrackItems', () => {
  it('lists items module by module, lessons before exercises', () => {
    const items = listTrackItems(modules, { lessons: {}, exercises: {} });
    expect(items.map((i) => i.id)).toEqual(['l1', 'l2', 'x1', 'l3', 'x2']);
    expect(items[0]).toMatchObject({ kind: 'lesson', href: '/lessons/l1', tone: 'todo' });
    expect(items[2]).toMatchObject({ kind: 'exercise', href: '/exercises/x1' });
  });

  it('uses the member progress and keeps the exact status text', () => {
    const items = listTrackItems(modules, {
      lessons: { l1: 'completed', l2: 'in_progress' },
      exercises: { x1: 'in_review', x2: 'locked' },
    });
    expect(items.map((i) => i.tone)).toEqual(['done', 'active', 'active', 'todo', 'locked']);
    expect(items[2]!.statusText).toBe('Chờ mentor review');
  });
});

describe('countTones / countByKind', () => {
  const items = listTrackItems(modules, {
    lessons: { l1: 'completed', l3: 'completed' },
    exercises: { x1: 'needs_changes', x2: 'locked' },
  });

  it('counts each tone, including zero', () => {
    expect(countTones(items)).toEqual({ done: 2, active: 1, todo: 1, locked: 1 });
    expect(countTones([])).toEqual({ done: 0, active: 0, todo: 0, locked: 0 });
  });

  it('splits done / total into lessons and exercises', () => {
    expect(countByKind(items)).toEqual({
      lessons: { done: 2, total: 3 },
      exercises: { done: 0, total: 2 },
    });
  });
});

describe('firstTrackItem', () => {
  it('returns the first lesson or exercise in reading order for guest preview (#197)', () => {
    expect(firstTrackItem(modules)).toEqual({ kind: 'lesson', id: 'l1', title: 'Giới thiệu' });
    expect(
      firstTrackItem([{ lessons: [], exercises: [{ id: 'x9', title: 'Quiz' }] } as never]),
    ).toEqual({ kind: 'exercise', id: 'x9', title: 'Quiz' });
    expect(firstTrackItem([])).toBeNull();
  });
});

describe('groupTrackItemsByModule', () => {
  it('groups items by module with per-module done counts', () => {
    const groups = groupTrackItemsByModule(modules, {
      lessons: { l1: 'completed' },
      exercises: { x2: 'completed' },
    });
    expect(groups.map((g) => ({ id: g.id, done: g.done, total: g.total }))).toEqual([
      { id: 'm1', done: 1, total: 3 },
      { id: 'm2', done: 1, total: 2 },
    ]);
  });
});
