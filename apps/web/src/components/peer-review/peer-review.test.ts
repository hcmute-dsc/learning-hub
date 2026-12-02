import { describe, expect, it } from 'vitest';
import { PEER_SUMMARY_MAX, type PeerReviewView } from '@hub/shared';
import {
  buildPeerReview,
  feedbackBadges,
  helpfulLockReason,
  peerAnchor,
  peerReviewSentMessage,
  reviewerLabel,
} from './peer-review';

const view = (over: Partial<PeerReviewView> = {}): PeerReviewView => ({
  id: 'p1',
  reviewer: null,
  isMine: false,
  notes: [],
  summary: 'Ổn',
  createdAt: '2026-12-01T03:00:00Z',
  helpful: false,
  helpfulLocked: false,
  report: null,
  hidden: false,
  canReact: false,
  canModerate: false,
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

  it('asks for an overall comment of reasonable length and names the field to focus (#261)', () => {
    expect(buildPeerReview(rubric, [], '   ')).toEqual({
      ok: false,
      error: 'Hãy viết nhận xét chung.',
      field: 'summary',
    });
    expect(buildPeerReview(rubric, [], 'x'.repeat(PEER_SUMMARY_MAX + 1))).toMatchObject({
      ok: false,
      field: 'summary',
    });
  });

  it('formats the sent confirmation copy (#261)', () => {
    expect(peerReviewSentMessage(0, 3)).toBe('Đã gửi góp ý (1/3 bài hôm nay).');
    expect(peerReviewSentMessage(3, 3)).toBe('Đã gửi góp ý (3/3 bài hôm nay).');
  });

  it('names the anchor the bell links to', () => {
    expect(peerAnchor('s1')).toBe('peer-s1');
  });
});

describe('feedbackBadges', () => {
  const report = { reason: null, reportedAt: '2026-12-01T04:00:00Z', open: true };

  it('shows nothing for plain advice', () => {
    expect(feedbackBadges(view())).toEqual([]);
  });

  it('tells the author their report waits, and staff that it was reported', () => {
    expect(feedbackBadges(view({ canReact: true, report })).map((b) => b.label)).toEqual([
      'Đã báo cáo, chờ mentor xem',
    ]);
    expect(feedbackBadges(view({ canModerate: true, report }))).toEqual([
      { label: 'Bị báo cáo', tone: 'warn' },
    ]);
  });

  it('marks helpful, handled and hidden advice', () => {
    expect(feedbackBadges(view({ helpful: true })).map((b) => b.label)).toEqual(['Hữu ích']);
    const closed = { ...report, open: false };
    expect(
      feedbackBadges(view({ canModerate: true, report: closed, hidden: true })).map((b) => b.label),
    ).toEqual(['Báo cáo đã xử lý', 'Đã ẩn']);
  });
});

describe('helpfulLockReason', () => {
  it('locks a counted mark and reported advice, and nothing else', () => {
    expect(helpfulLockReason(view())).toBeNull();
    expect(helpfulLockReason(view({ helpful: true }))).toBeNull();
    expect(helpfulLockReason(view({ helpful: true, helpfulLocked: true }))).toMatch(/hồ sơ/);
    const report = { reason: null, reportedAt: '2026-12-01T04:00:00Z', open: true };
    expect(helpfulLockReason(view({ report }))).toMatch(/báo cáo/);
  });
});
