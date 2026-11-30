import { gradeQuestion, glossaryCandidates, quizCandidates, toCardView } from './cards';

const track = {
  id: '00000000-0000-7000-8000-000000000001',
  slug: 'git',
  title: 'Git',
  glossary: [
    { term: 'commit', anchor: 'commit', meaning: 'lưu một phiên bản', see: [] },
    { term: 'Pull request', anchor: 'pull-request', meaning: 'đề nghị gộp code', see: [] },
  ],
};

const quiz = {
  id: '00000000-0000-7000-8000-000000000002',
  title: 'Quiz Git',
  track: { slug: 'git', title: 'Git' },
  spec: {
    questions: [
      { id: 'q1', type: 'single', prompt: 'Lệnh lưu?', options: ['add', 'commit'], answer: 1 },
      { id: 'q2', type: 'short_text', prompt: 'Viết tắt PR?', answer: ['pull request'] },
    ],
  },
};

describe('glossaryCandidates', () => {
  it('makes one card per term of the completed lessons, once, in reading order', () => {
    const cards = glossaryCandidates(
      [
        { trackId: track.id, terms: ['pull request', 'commit'] },
        { trackId: track.id, terms: ['commit', 'unknown-term'] },
      ],
      [track],
    );
    expect(cards.map((c) => c.sourceKey)).toEqual(['pull-request', 'commit']);
    expect(cards[0]).toMatchObject({ sourceKind: 'glossary', sourceId: track.id });
  });

  it('gives nothing for a track without a glossary or not loaded', () => {
    expect(glossaryCandidates([{ trackId: 'x', terms: ['commit'] }], [track])).toEqual([]);
    expect(
      glossaryCandidates(
        [{ trackId: track.id, terms: ['commit'] }],
        [{ ...track, glossary: null }],
      ),
    ).toEqual([]);
  });
});

describe('quizCandidates', () => {
  it('makes one card per question', () => {
    expect(quizCandidates([quiz]).map((c) => c.key)).toEqual([
      `quiz:${quiz.id}:q1`,
      `quiz:${quiz.id}:q2`,
    ]);
  });

  it('skips a quiz whose stored spec no longer parses', () => {
    expect(quizCandidates([{ ...quiz, spec: { questions: [] } }])).toEqual([]);
  });
});

describe('toCardView', () => {
  it('never sends the quiz answer or explanation', () => {
    const view = toCardView('card-1', quizCandidates([quiz])[0]);
    expect(view).toEqual({
      id: 'card-1',
      track: { slug: 'git', title: 'Git' },
      kind: 'quiz',
      exercise: { id: quiz.id, title: 'Quiz Git' },
      question: { id: 'q1', type: 'single', prompt: 'Lệnh lưu?', options: ['add', 'commit'] },
    });
  });

  it('shows the whole glossary entry (the member reveals the meaning)', () => {
    const view = toCardView(
      'card-2',
      glossaryCandidates([{ trackId: track.id, terms: ['commit'] }], [track])[0],
    );
    expect(view).toMatchObject({
      kind: 'glossary',
      term: { term: 'commit', meaning: 'lưu một phiên bản' },
    });
  });
});

describe('gradeQuestion', () => {
  const [single, short] = quizCandidates([quiz]).map((c) =>
    c.content.kind === 'quiz' ? c.content.question : null,
  );

  it('grades like a quiz attempt, loose on short text', () => {
    expect(gradeQuestion(single!, 1).correct).toBe(true);
    expect(gradeQuestion(single!, 0)).toMatchObject({ correct: false, correctAnswer: 1 });
    expect(gradeQuestion(short!, '  Pull   Request ').correct).toBe(true);
  });
});
