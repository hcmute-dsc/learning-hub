import type { ExerciseContext } from '../catalog/catalog.reader';
import { toExerciseView } from './exercise-view';
import { toSubmissionView } from './submission-view';

function exercise(over: Partial<ExerciseContext>): ExerciseContext {
  return {
    id: 'e1',
    slug: 'git-basics-quiz',
    title: 'Git cơ bản',
    type: 'quiz',
    difficulty: 'easy',
    statementMd: '# Quiz',
    spec: {},
    hints: [],
    solutionMd: null,
    approaches: [],
    mentorNotesMd: null,
    requiresReview: false,
    capstone: false,
    contentVersionId: 'cv1',
    track: { id: 't1', slug: 'git', title: 'Git', starterRepo: 'hcmute-dsc/git-starter' },
    module: { slug: 'basics', title: 'Cơ bản' },
    lesson: null,
    prerequisites: [],
    ...over,
  };
}

const member = {
  state: 'not_started' as const,
  lockedBy: [],
  attempts: 0,
  openedHints: new Set<number>(),
  solutionUnlocked: false,
  approachesUnlocked: false,
  previous: null,
  next: null,
};

describe('toExerciseView', () => {
  it('passes the neighbours in reading order through (learning-hub#182)', () => {
    const previous = { kind: 'lesson' as const, id: 'l1', title: 'Bài 1' };
    const next = { kind: 'exercise' as const, id: 'e2', title: 'Bài tập 2' };
    const view = toExerciseView(exercise({ type: 'self_check', spec: { checklist: ['x'] } }), {
      ...member,
      previous,
      next,
    });
    expect(view.previous).toEqual(previous);
    expect(view.next).toEqual(next);
  });

  it('never sends quiz answers or explanations', () => {
    const view = toExerciseView(
      exercise({
        spec: {
          passScore: 0.5,
          questions: [
            {
              id: 'q1',
              type: 'single',
              prompt: 'Lệnh nào?',
              options: ['git add', 'git push'],
              answer: 0,
              explanation: 'Vì…',
            },
            { id: 'q2', type: 'short_text', prompt: 'Tên?', answer: ['main'] },
          ],
        },
      }),
      member,
    );
    expect(view.quiz).toEqual({
      passScore: 0.5,
      questions: [
        { id: 'q1', type: 'single', prompt: 'Lệnh nào?', options: ['git add', 'git push'] },
        { id: 'q2', type: 'short_text', prompt: 'Tên?' },
      ],
    });
    expect(JSON.stringify(view)).not.toMatch(/answer|explanation|Vì…|main"/);
    expect(view.code ?? view.project ?? view.selfCheck).toBeUndefined();
  });

  it('attaches quiz.review with answers and explanations only when completed (learning-hub#207)', () => {
    const quizExercise = exercise({
      spec: {
        passScore: 0.5,
        questions: [
          {
            id: 'q1',
            type: 'single',
            prompt: 'Lệnh nào?',
            options: ['git add', 'git push'],
            answer: 0,
            explanation: 'git add đưa file vào staging.',
          },
        ],
      },
    });
    const passedQuiz = { id: 'sub-1', attempt: 1, answers: { answers: { q1: 0 }, score: 1 } };

    // Still hidden when not completed, even if passedQuiz is passed in by mistake
    const uncompleted = toExerciseView(quizExercise, {
      ...member,
      state: 'attempted',
      passedQuiz,
    });
    expect(uncompleted.quiz?.review).toBeUndefined();
    expect(JSON.stringify(uncompleted)).not.toMatch(/staging|explanation/);

    // Revealed once completed so reloading the page still shows answers & explanations
    const completed = toExerciseView(quizExercise, {
      ...member,
      state: 'completed',
      passedQuiz,
    });
    expect(completed.quiz?.review).toEqual({
      answers: { q1: 0 },
      result: {
        submissionId: 'sub-1',
        attempt: 1,
        score: 1,
        passed: true,
        questions: [
          {
            id: 'q1',
            correct: true,
            correctAnswer: 0,
            explanation: 'git add đưa file vào staging.',
          },
        ],
      },
    });
  });

  it('code: starter repo from the track, path and submit kind (with default) from the spec', () => {
    const view = toExerciseView(
      exercise({
        type: 'code',
        spec: {
          starterPath: 'first-pull-request',
          checker: { workflow: 'check.yml', tests: 'tests/' },
          runtime: { language: 'python' },
        },
      }),
      member,
    );
    expect(view.code).toEqual({
      starterRepo: 'hcmute-dsc/git-starter',
      starterPath: 'first-pull-request',
      submitKind: 'github_pr',
    });
    expect(view.quiz).toBeUndefined();
  });

  it('project and self-check blocks', () => {
    const project = toExerciseView(
      exercise({ type: 'project', spec: { rubric: [{ criterion: 'Chạy được' }] } }),
      member,
    );
    expect(project.project).toEqual({
      deliverable: 'github_repo_or_pr',
      rubric: [{ criterion: 'Chạy được', weight: 1 }],
    });
    const selfCheck = toExerciseView(
      exercise({ type: 'self_check', spec: { checklist: ['Đã cài Git'] } }),
      member,
    );
    expect(selfCheck.selfCheck).toEqual({ checklist: ['Đã cài Git'] });
  });

  it('lockedBy is empty unless the exercise is locked', () => {
    const spec = { checklist: ['x'] };
    const lockedBy = [{ id: 'e0', title: 'Bài trước' }];
    const base = exercise({ type: 'self_check', spec });
    expect(toExerciseView(base, { ...member, state: 'locked', lockedBy }).lockedBy).toEqual(
      lockedBy,
    );
    expect(toExerciseView(base, { ...member, state: 'completed', lockedBy }).lockedBy).toEqual([]);
  });
});

describe('toExerciseView: hints and solution (PRD F11)', () => {
  const withExtras = exercise({
    type: 'self_check',
    spec: { checklist: ['x'] },
    hints: [
      { position: 1, cost: 0, bodyMd: 'HINT-ONE' },
      { position: 2, cost: 2, bodyMd: 'HINT-TWO' },
    ],
    solutionMd: 'SECRET-SOLUTION',
  });

  it('sends neither unopened hints nor a locked solution', () => {
    const view = toExerciseView(withExtras, member);
    expect(view.hints).toEqual({
      total: 2,
      opened: [],
      next: { position: 1, cost: 0, ready: true },
    });
    expect(view.solution).toEqual({ unlocked: false, bodyMd: null });
    expect(JSON.stringify(view)).not.toMatch(/HINT-ONE|HINT-TWO|SECRET-SOLUTION/);
  });

  it('sends opened hints and an unlocked solution', () => {
    const view = toExerciseView(withExtras, {
      ...member,
      attempts: 1,
      openedHints: new Set([1]),
      solutionUnlocked: true,
      approachesUnlocked: false,
    });
    expect(view.hints.opened).toEqual([{ position: 1, bodyMd: 'HINT-ONE' }]);
    expect(view.hints.next).toEqual({ position: 2, cost: 2, ready: false });
    expect(JSON.stringify(view)).not.toMatch(/HINT-TWO/);
    expect(view.solution).toEqual({ unlocked: true, bodyMd: 'SECRET-SOLUTION' });
  });

  it('never sends mentor notes to the member, even with everything unlocked (#43)', () => {
    const view = toExerciseView(
      { ...withExtras, mentorNotesMd: 'MENTOR-ONLY-NOTES' },
      {
        ...member,
        attempts: 5,
        openedHints: new Set([1, 2]),
        solutionUnlocked: true,
        approachesUnlocked: false,
      },
    );
    expect(JSON.stringify(view)).not.toMatch(/MENTOR-ONLY-NOTES/);
    expect(view).not.toHaveProperty('mentorNotesMd');
  });

  it('has no solution block when the exercise has no solution', () => {
    const plain = toExerciseView(
      exercise({ type: 'self_check', spec: { checklist: ['x'] } }),
      member,
    );
    expect(plain.solution).toBeNull();
    expect(plain.hints).toEqual({ total: 0, opened: [], next: null });
  });
});

describe('toSubmissionView', () => {
  const row = {
    id: 's1',
    exerciseId: 'e1',
    attempt: 2,
    sourceType: 'quiz_answers',
    sourceUrl: null,
    note: null,
    status: 'passed',
    answers: { answers: { q1: 0 }, score: 0.75 },
    submittedAt: new Date('2026-11-16T10:00:00Z'),
    sharedAt: null as Date | null,
    exercise: { title: 'Git cơ bản', requiresReview: false },
  };

  it('maps the row and reads the quiz score from answers', () => {
    expect(toSubmissionView(row)).toEqual({
      id: 's1',
      exerciseId: 'e1',
      exerciseTitle: 'Git cơ bản',
      attempt: 2,
      sourceType: 'quiz_answers',
      sourceUrl: null,
      note: null,
      status: 'passed',
      score: 0.75,
      submittedAt: '2026-11-16T10:00:00.000Z',
      review: null,
      shared: false,
      canShare: false,
    });
  });

  it('says whether the submission is shared and may be shared (learning-hub#40)', () => {
    const pr = {
      ...row,
      sourceType: 'github_pr',
      sourceUrl: 'https://github.com/alice/git/pull/1',
      answers: null,
    };
    expect(toSubmissionView(pr)).toMatchObject({ shared: false, canShare: true });
    expect(toSubmissionView({ ...pr, sharedAt: new Date() }).shared).toBe(true);
    // passed but waiting for a mentor: not a solution yet
    const waiting = { ...pr, exercise: { title: 'x', requiresReview: true } };
    expect(toSubmissionView(waiting).canShare).toBe(false);
  });

  it('score is null for non-quiz submissions', () => {
    expect(toSubmissionView({ ...row, sourceType: 'self_check', answers: null }).score).toBeNull();
  });
});
