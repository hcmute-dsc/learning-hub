import { describe, expect, it } from 'vitest';
import { pickSampleExercises } from './sample-exercises';

type Difficulty = 'easy' | 'medium' | 'hard';

function chapter(slug: string, exercises: [string, Difficulty][]) {
  return {
    slug,
    title: `Chương ${slug}`,
    exercises: exercises.map(([id, difficulty]) => ({
      id,
      title: `Bài ${id}`,
      type: 'code' as const,
      difficulty,
    })),
  };
}

const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('pickSampleExercises (learning-hub#326)', () => {
  it('takes the easiest exercise of each chapter, the first one on a tie', () => {
    const modules = [
      chapter('a', [
        ['a1', 'medium'],
        ['a2', 'easy'],
        ['a3', 'easy'],
      ]),
      chapter('b', [
        ['b1', 'hard'],
        ['b2', 'medium'],
      ]),
      chapter('c', [['c1', 'hard']]),
    ];
    expect(ids(pickSampleExercises(modules))).toEqual(['a2', 'b2', 'c1']);
  });

  it('spreads the picks from the first to the last chapter when there are more chapters', () => {
    const modules = ['a', 'b', 'c', 'd', 'e'].map((s) => chapter(s, [[`${s}1`, 'easy']]));
    expect(ids(pickSampleExercises(modules))).toEqual(['a1', 'c1', 'e1']);
    expect(ids(pickSampleExercises(modules, 2))).toEqual(['a1', 'e1']);
    expect(ids(pickSampleExercises(modules, 1))).toEqual(['a1']);
  });

  it('fills up in reading order when there are fewer chapters, and keeps reading order', () => {
    const modules = [
      chapter('a', [
        ['a1', 'hard'],
        ['a2', 'easy'],
        ['a3', 'medium'],
      ]),
    ];
    expect(ids(pickSampleExercises(modules))).toEqual(['a1', 'a2', 'a3']);
    expect(ids(pickSampleExercises(modules, 2))).toEqual(['a1', 'a2']);
  });

  it('skips chapters without exercises and tells which chapter each pick is in', () => {
    const modules = [chapter('a', []), chapter('b', [['b1', 'easy']])];
    expect(pickSampleExercises(modules)).toEqual([
      expect.objectContaining({
        id: 'b1',
        moduleIndex: 1,
        moduleSlug: 'b',
        moduleTitle: 'Chương b',
      }),
    ]);
  });

  it('returns nothing for a track without exercises or a zero max', () => {
    expect(pickSampleExercises([chapter('a', [])])).toEqual([]);
    expect(pickSampleExercises([chapter('a', [['a1', 'easy']])], 0)).toEqual([]);
  });
});
