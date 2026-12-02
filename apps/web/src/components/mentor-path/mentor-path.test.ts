import { describe, expect, it } from 'vitest';
import type { MentorPathTrack } from '@hub/shared';
import {
  conditionLabel,
  mentorPathEmptyText,
  mentorPathIntro,
  rejectionNote,
  traineeSummary,
  trackStatusText,
} from './mentor-path';

const track = (over: Partial<MentorPathTrack> = {}): MentorPathTrack => ({
  slug: 'git',
  title: 'Git',
  completedAt: '2026-11-20T03:00:00Z',
  state: 'can_apply',
  lastApplication: null,
  ...over,
});

const rejected = {
  status: 'rejected' as const,
  createdAt: '2026-11-21T03:00:00Z',
  decidedAt: '2026-11-22T03:00:00Z',
  note: 'Thêm vài câu trả lời nữa nhé',
};

describe('conditionLabel', () => {
  it('shows progress and never more than the target', () => {
    expect(conditionLabel({ key: 'helpful_answers', have: 2, need: 3, met: false })).toBe(
      'Có 2/3 câu trả lời Hỏi đáp được đánh dấu hữu ích',
    );
    expect(conditionLabel({ key: 'helpful_peer_reviews', have: 7, need: 2, met: true })).toBe(
      'Có 2/2 góp ý chéo được đánh dấu hữu ích',
    );
  });
});

describe('trackStatusText', () => {
  it('says nothing next to the button for a first application', () => {
    expect(trackStatusText(track())).toBeNull();
  });

  it('invites a new application after a rejection', () => {
    expect(trackStatusText(track({ lastApplication: rejected }))).toContain('đăng ký lại');
  });

  it('explains pending, mentor and not eligible', () => {
    expect(trackStatusText(track({ state: 'pending' }))).toContain('chờ admin');
    expect(trackStatusText(track({ state: 'mentor' }))).toContain('đang là mentor');
    expect(trackStatusText(track({ state: 'not_eligible' }))).toContain('điều kiện');
  });
});

describe('rejectionNote', () => {
  it('shows the admin note of the latest rejection', () => {
    expect(rejectionNote(track({ lastApplication: rejected }))).toBe(
      'Thêm vài câu trả lời nữa nhé',
    );
  });

  it('hides it once the member mentors the track, or when the last one was approved', () => {
    expect(rejectionNote(track({ state: 'mentor', lastApplication: rejected }))).toBeNull();
    expect(
      rejectionNote(track({ lastApplication: { ...rejected, status: 'approved', note: null } })),
    ).toBeNull();
  });
});

describe('traineeSummary', () => {
  it('lists the tracks with their guide', () => {
    const guide = { id: 'g', githubLogin: 'binh', displayName: 'Bình', avatarUrl: null };
    expect(
      traineeSummary({
        tracks: [
          { slug: 'git', title: 'Git', guide },
          { slug: 'sql', title: 'SQL', guide: null },
        ],
      }),
    ).toBe('Git (hướng dẫn: Bình), SQL');
  });
});

describe('mentorPath copy for existing mentors (learning-hub#195)', () => {
  it('clarifies that conditions apply to additional tracks when already a mentor', () => {
    expect(mentorPathIntro(true)).toContain('đã là mentor');
    expect(mentorPathIntro(true)).toContain('thêm lộ trình');
    expect(mentorPathIntro(false)).not.toContain('đã là mentor');
    expect(mentorPathEmptyText(true)).toContain('Hoàn thành thêm một lộ trình');
    expect(mentorPathEmptyText(false)).toContain('Hoàn thành một lộ trình');
  });
});
