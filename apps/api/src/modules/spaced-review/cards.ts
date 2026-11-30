import { quizSpecSchema } from '@hub/content';
import type { GlossaryTerm, SpacedReviewCardView, SpacedReviewKind } from '@hub/shared';
import { lessonTerms } from '../catalog/glossary-views';
import { toQuizQuestionView } from '../submissions/exercise-view';
import type { QuizQuestionSpec } from '../submissions/exercise-spec';
import { gradeQuiz, type QuizGrade } from '../submissions/grading';

/**
 * What can be reviewed (learning-hub#141), built fresh from the catalog on every visit:
 * - the glossary terms of lessons the member completed (`lessons.terms` matched in the
 *   track's glossary.yaml, like the "Từ mới trong bài" box);
 * - every question of quizzes the member completed.
 * Pure functions, tested in cards.spec.ts.
 */

type TrackRef = { slug: string; title: string };

export interface Candidate {
  key: string;
  sourceKind: SpacedReviewKind;
  /** track id (glossary) or exercise id (quiz) */
  sourceId: string;
  /** term anchor (glossary) or question id (quiz) */
  sourceKey: string;
  track: TrackRef;
  content:
    | { kind: 'glossary'; term: GlossaryTerm }
    | { kind: 'quiz'; exercise: { id: string; title: string }; question: QuizQuestionSpec };
}

export const cardKey = (kind: SpacedReviewKind, sourceId: string, sourceKey: string): string =>
  `${kind}:${sourceId}:${sourceKey}`;

export interface CompletedLessonRow {
  trackId: string;
  terms: string[];
}

export interface GlossaryTrackRow extends TrackRef {
  id: string;
  glossary: unknown;
}

/** One card per glossary term of the completed lessons, in reading order, without repeats. */
export function glossaryCandidates(
  lessons: CompletedLessonRow[],
  tracks: GlossaryTrackRow[],
): Candidate[] {
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const lesson of lessons) {
    const track = trackById.get(lesson.trackId);
    if (!track) continue;
    for (const term of lessonTerms(track.glossary, lesson.terms)) {
      const key = cardKey('glossary', track.id, term.anchor);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        sourceKind: 'glossary',
        sourceId: track.id,
        sourceKey: term.anchor,
        track: { slug: track.slug, title: track.title },
        content: { kind: 'glossary', term },
      });
    }
  }
  return out;
}

export interface CompletedQuizRow {
  id: string;
  title: string;
  spec: unknown;
  track: TrackRef;
}

/** One card per question of the completed quizzes. A spec that no longer parses is skipped. */
export function quizCandidates(quizzes: CompletedQuizRow[]): Candidate[] {
  const out: Candidate[] = [];
  for (const quiz of quizzes) {
    const spec = quizSpecSchema.safeParse(quiz.spec);
    if (!spec.success) continue;
    for (const question of spec.data.questions) {
      out.push({
        key: cardKey('quiz', quiz.id, question.id),
        sourceKind: 'quiz',
        sourceId: quiz.id,
        sourceKey: question.id,
        track: quiz.track,
        content: { kind: 'quiz', exercise: { id: quiz.id, title: quiz.title }, question },
      });
    }
  }
  return out;
}

/** The member-facing card. A quiz question loses its answer and explanation (toQuizQuestionView). */
export function toCardView(id: string, candidate: Candidate): SpacedReviewCardView {
  const { content, track } = candidate;
  if (content.kind === 'glossary') return { id, track, kind: 'glossary', term: content.term };
  return {
    id,
    track,
    kind: 'quiz',
    exercise: content.exercise,
    question: toQuizQuestionView(content.question),
  };
}

/** Grades one quiz question with the same rule as a quiz attempt (grading.ts). */
export function gradeQuestion(
  question: QuizQuestionSpec,
  answer: number | number[] | string,
): QuizGrade['questions'][number] {
  const answers = { [question.id]: answer };
  const grade = gradeQuiz({ shuffle: false, passScore: 1, questions: [question] }, answers);
  return grade.questions[0];
}
