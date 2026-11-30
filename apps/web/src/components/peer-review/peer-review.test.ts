import { describe, expect, it } from 'vitest';
import { PEER_SUMMARY_MAX, type PeerReviewView } from '@hub/shared';
import { buildPeerReview, peerAnchor, reviewerLabel } from './peer-review';

const view = (over: Partial<PeerReviewView> = {}): PeerReviewView => ({
  id: 'p1',
  reviewer: null,
  isMine: false,
  notes: [],
  summary: 'Ổn',
  createdAt: '2026-12-01T03:00:00Z',
  ...over,
});

describe('reviewerLabel', () => {
  it('keeps the reviewer anonymous unless the API sent a name', () => {
    expect(reviewerLabel(view())).toBe('Một bạn cùng học');
    expect(reviewerLabel(view({ isMine: true }))).toBe('Bạn');
    const an = { id: 'an', githubLogin: 'an-dev', displayName: 'An', avatarUrl: null };
    expect(reviewerLabel(view({ reviewer: an }))).toBe('An (@an-dev)');
  });
});

describe('buildPeerReview', () => {
  const rubric = [{ criterion: 'Đúng yêu cầu' }, { criterion: 'Code sạch' }];

  it('sends one trimmed note per rubric line, in order, empty ones included', () => {
    expect(buildPeerReview(rubric, ['  Tốt '], ' Ổn ')).toEqual({
      ok: true,
      input: {
        notes: [
          { criterion: 'Đúng yêu cầu', note: 'Tốt' },
          { criterion: 'Code sạch', note: '' },
        ],
        summary: 'Ổn',
      },
    });
  });

  it('asks for an overall comment of reasonable length', () => {
    expect(buildPeerReview(rubric, [], '   ')).toEqual({
      ok: false,
      error: 'Hãy viết nhận xét chung.',
    });
    expect(buildPeerReview(rubric, [], 'x'.repeat(PEER_SUMMARY_MAX + 1)).ok).toBe(false);
  });

  it('names the anchor the bell links to', () => {
    expect(peerAnchor('s1')).toBe('peer-s1');
  });
});
