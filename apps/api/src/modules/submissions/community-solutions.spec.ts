import {
  assertCanShare,
  canShareSubmission,
  communityView,
  exerciseHasSolutions,
  pickCommunitySolutions,
  type SharedSubmissionRow,
} from './community-solutions';
import { completesExercise } from './exercise-state';

const person = (id: string) => ({ id, githubLogin: id, displayName: id, avatarUrl: null });

function row(over: Partial<SharedSubmissionRow> & { id: string; userId: string }) {
  return {
    sourceType: 'github_pr',
    sourceUrl: `https://github.com/${over.userId}/sql/pull/1`,
    status: 'passed',
    submittedAt: new Date('2026-12-01T03:00:00Z'),
    user: person(over.userId),
    ...over,
  };
}

describe('completesExercise', () => {
  it('approved always, passed only without review', () => {
    expect(completesExercise('approved', true)).toBe(true);
    expect(completesExercise('passed', false)).toBe(true);
    expect(completesExercise('passed', true)).toBe(false);
    expect(completesExercise('failed', false)).toBe(false);
    expect(completesExercise('awaiting_review', true)).toBe(false);
  });
});

describe('exerciseHasSolutions', () => {
  it('code and project exercises only; quiz and self_check have nothing to share', () => {
    expect(exerciseHasSolutions('code')).toBe(true);
    expect(exerciseHasSolutions('project')).toBe(true);
    expect(exerciseHasSolutions('quiz')).toBe(false);
    expect(exerciseHasSolutions('self_check')).toBe(false);
  });
});

describe('canShareSubmission', () => {
  it('a PR, commit or link that completed the exercise', () => {
    for (const sourceType of ['github_pr', 'github_commit', 'link']) {
      expect(canShareSubmission({ sourceType, status: 'passed', requiresReview: false })).toBe(
        true,
      );
    }
    expect(
      canShareSubmission({ sourceType: 'link', status: 'approved', requiresReview: true }),
    ).toBe(true);
  });

  it('never quiz answers or a self-check, even when they passed', () => {
    for (const sourceType of ['quiz_answers', 'self_check']) {
      expect(canShareSubmission({ sourceType, status: 'passed', requiresReview: false })).toBe(
        false,
      );
    }
  });

  it('never an attempt that did not complete the exercise', () => {
    for (const status of ['submitted', 'testing', 'failed', 'errored', 'changes_requested']) {
      expect(canShareSubmission({ sourceType: 'github_pr', status, requiresReview: false })).toBe(
        false,
      );
    }
    // passed the checks but a mentor has not approved it yet
    expect(canShareSubmission({ sourceType: 'link', status: 'passed', requiresReview: true })).toBe(
      false,
    );
  });
});

describe('assertCanShare', () => {
  const failed = { sourceType: 'github_pr', status: 'failed', requiresReview: false };

  it('refuses to share an unfinished attempt with 409', () => {
    expect(() => assertCanShare(true, failed)).toThrow(expect.objectContaining({ status: 409 }));
  });

  it('always lets the member turn sharing off', () => {
    expect(() => assertCanShare(false, failed)).not.toThrow();
    expect(() =>
      assertCanShare(false, {
        sourceType: 'quiz_answers',
        status: 'passed',
        requiresReview: false,
      }),
    ).not.toThrow();
  });
});

describe('pickCommunitySolutions', () => {
  it("keeps each member's newest shared solution only", () => {
    const rows = [
      row({ id: 'a2', userId: 'alice', submittedAt: new Date('2026-12-02T00:00:00Z') }),
      row({ id: 'b1', userId: 'bob' }),
      row({ id: 'a1', userId: 'alice' }),
    ];
    const list = pickCommunitySolutions(rows, 'bob', false);
    expect(list.map((s) => s.submissionId)).toEqual(['a2', 'b1']);
    expect(list.map((s) => s.mine)).toEqual([false, true]);
    expect(list[0]).toEqual({
      submissionId: 'a2',
      member: person('alice'),
      sourceType: 'github_pr',
      sourceUrl: 'https://github.com/alice/sql/pull/1',
      submittedAt: '2026-12-02T00:00:00.000Z',
      mine: false,
    });
  });

  it('skips a shared row that no longer completes the exercise, and falls back to an older one', () => {
    const rows = [
      row({ id: 'a2', userId: 'alice', status: 'failed' }),
      row({ id: 'a1', userId: 'alice' }),
    ];
    expect(pickCommunitySolutions(rows, 'x', false).map((s) => s.submissionId)).toEqual(['a1']);
  });

  it('needs the approval when the exercise is reviewed', () => {
    const rows = [
      row({ id: 'a1', userId: 'alice', status: 'passed' }),
      row({ id: 'b1', userId: 'bob', status: 'approved' }),
    ];
    expect(pickCommunitySolutions(rows, 'x', true).map((s) => s.submissionId)).toEqual(['b1']);
  });

  it('drops rows without a safe https link', () => {
    const rows = [
      row({ id: 'a1', userId: 'alice', sourceUrl: null }),
      row({ id: 'b1', userId: 'bob', sourceUrl: 'javascript:alert(1)' }),
      row({ id: 'c1', userId: 'carol', sourceType: 'quiz_answers' }),
    ];
    expect(pickCommunitySolutions(rows, 'x', false)).toEqual([]);
  });
});

describe('communityView', () => {
  const all = pickCommunitySolutions(
    [row({ id: 'a1', userId: 'alice' }), row({ id: 'b1', userId: 'bob' })],
    'x',
    false,
  );

  it('shows the count but no solution before the viewer completed the exercise', () => {
    expect(communityView(all, false)).toEqual({
      applies: true,
      unlocked: false,
      total: 2,
      solutions: [],
    });
  });

  it('shows the solutions once unlocked, at most `limit`', () => {
    const view = communityView(all, true, 1);
    expect(view.total).toBe(2);
    expect(view.solutions.map((s) => s.submissionId)).toEqual(['a1']);
  });
});
