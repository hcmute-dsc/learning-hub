import { describe, expect, it } from 'vitest';
import {
  TONE_CLASS,
  bannerReview,
  statusBanner,
  submissionNextStep,
  submissionTone,
} from './exercise-status';

describe('statusBanner', () => {
  it('has no banner while the panel or header already states the status (#254)', () => {
    expect(statusBanner('not_started')).toBeNull();
    expect(statusBanner('attempted')).toBeNull();
    expect(statusBanner('completed')).toBeNull();
  });

  it('gives each waiting or blocked state its own tone', () => {
    expect(statusBanner('locked')?.tone).toBe('neutral');
    expect(statusBanner('testing')?.tone).toBe('info');
    expect(statusBanner('in_review')?.tone).toBe('review');
    expect(statusBanner('needs_changes')?.tone).toBe('warning');
  });
});

describe('TONE_CLASS', () => {
  it('uses semantic design-system tokens without raw palette or dark overrides', () => {
    for (const cls of Object.values(TONE_CLASS)) {
      expect(cls).not.toMatch(/dark:|orange-|emerald-|violet-|red-|sky-|amber-/);
    }
  });
});

describe('submissionNextStep (#249)', () => {
  it('tells the learner who reviews, roughly how long, and where notifications arrive', () => {
    const msg = submissionNextStep('awaiting_review');
    expect(msg).toMatch(/Mentor/i);
    expect(msg).toMatch(/3 ngày/);
    expect(msg).toMatch(/chuông/);
    expect(msg).toMatch(/email/);
  });
});

describe('submissionTone', () => {
  it('maps results to tones', () => {
    expect(submissionTone('passed')).toBe('success');
    expect(submissionTone('approved')).toBe('success');
    expect(submissionTone('failed')).toBe('danger');
    expect(submissionTone('errored')).toBe('danger');
    expect(submissionTone('changes_requested')).toBe('warning');
    expect(submissionTone('awaiting_review')).toBe('review');
    expect(submissionTone('submitted')).toBe('info');
    expect(submissionTone('testing')).toBe('info');
  });
});

describe('bannerReview', () => {
  const review = {
    id: 'r1',
    outcome: 'changes_requested' as const,
    summaryMd: 'Sửa index.',
    rubricScores: [],
    rubricTotal: null,
    reviewer: { id: 'm1', githubLogin: 'mentor', displayName: 'Mentor', avatarUrl: null },
    completedAt: '2026-11-17T08:00:00.000Z',
    praisedAt: null,
  };
  const history = [
    { id: 's2', review: null },
    { id: 's1', review },
  ];

  it('picks the newest finished review only when changes were requested (#254)', () => {
    expect(bannerReview('needs_changes', history)).toEqual({ submissionId: 's1', review });
    expect(bannerReview('completed', history)).toBeNull();
  });

  it('stays quiet while a new attempt waits for review', () => {
    expect(bannerReview('in_review', history)).toBeNull();
    expect(bannerReview('needs_changes', [{ id: 's1', review: null }])).toBeNull();
  });
});
