import { DIFFICULTIES } from '@hub/shared';
import type { ModuleOutlineData } from '@/components/learn/ModuleOutline';

type OutlineExercise = ModuleOutlineData['exercises'][number];

export interface SampleExercise extends OutlineExercise {
  /** 0-based position of its chapter, shown as "Chương n + 1" */
  moduleIndex: number;
  moduleSlug: string;
  moduleTitle: string;
}

/**
 * The few exercises a signed-out visitor sees on the track page (learning-hub#326), so the
 * page shows what learners will actually do, like Exercism's track page.
 *
 * Rule: one exercise per chapter, the easiest one (first in the chapter on a tie), because a
 * visitor judges a track by where it starts. With more chapters than `max`, take them evenly
 * from first to last chapter so the samples show how the track grows. With fewer, fill up
 * with the next exercises in reading order. The result keeps reading order.
 */
export function pickSampleExercises(
  modules: Pick<ModuleOutlineData, 'slug' | 'title' | 'exercises'>[],
  max = 3,
): SampleExercise[] {
  if (max <= 0) return [];
  const all: SampleExercise[] = modules.flatMap((m, moduleIndex) =>
    m.exercises.map((x) => ({
      ...x,
      moduleIndex,
      moduleSlug: m.slug,
      moduleTitle: m.title,
    })),
  );

  const easiestPerModule: SampleExercise[] = [];
  for (let i = 0; i < modules.length; i++) {
    const inModule = all.filter((x) => x.moduleIndex === i);
    if (inModule.length === 0) continue;
    // reduce keeps the earlier one on a tie, so position breaks ties
    easiestPerModule.push(
      inModule.reduce((best, x) => (rank(x.difficulty) < rank(best.difficulty) ? x : best)),
    );
  }

  let picked: SampleExercise[];
  if (easiestPerModule.length > max) {
    const last = easiestPerModule.length - 1;
    const indexes = new Set(
      Array.from({ length: max }, (_, i) => (max === 1 ? 0 : Math.round((i * last) / (max - 1)))),
    );
    picked = [...indexes].map((i) => easiestPerModule[i]);
  } else {
    picked = [...easiestPerModule];
    for (const x of all) {
      if (picked.length >= max) break;
      if (!picked.includes(x)) picked.push(x);
    }
  }

  const order = new Map(all.map((x, i) => [x, i]));
  return picked.sort((a, b) => order.get(a)! - order.get(b)!);
}

function rank(difficulty: OutlineExercise['difficulty']): number {
  return DIFFICULTIES.indexOf(difficulty);
}
