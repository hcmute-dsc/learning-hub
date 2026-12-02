import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ReviewQueueItem } from '@hub/shared';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { QueueFilterForm } from './QueueFilterForm';
import { ReviewQueueTable } from './ReviewQueueTable';

const baseItem = (over: Partial<ReviewQueueItem> = {}): ReviewQueueItem => ({
  submissionId: 'sub-1',
  attempt: 1,
  submittedAt: '2026-12-01T08:00:00Z',
  hoursWaiting: 80,
  overTarget: true,
  member: { id: 'u-1', githubLogin: 'an', displayName: 'An', avatarUrl: null },
  exercise: { id: 'ex-1', title: 'Dự án Docker' },
  track: { slug: 'docker', title: 'Docker' },
  openReview: null,
  ...over,
});

describe('ReviewQueueTable (#250)', () => {
  it('links the exercise title and shows both "Xem" and "Nhận review" for unclaimed rows', () => {
    const html = renderToStaticMarkup(
      createElement(ReviewQueueTable, { items: [baseItem()], meId: 'mentor-1' }),
    );
    expect(html).toContain('href="/review/sub-1"');
    expect(html).toContain('Dự án Docker');
    expect(html).toContain('>Xem<');
    expect(html).toContain('Nhận review');
    expect(html).toContain('Quá hạn');
    expect(html).not.toMatch(/orange-|dark:/);
  });
});

describe('QueueFilterForm (#250)', () => {
  it('renders the "Mentee của tôi" quick toggle and Vietnamese "Lộ trình" label', () => {
    const html = renderToStaticMarkup(
      createElement(QueueFilterForm, {
        filter: { track: null, mentee: null, myMentees: false },
        options: { tracks: [{ slug: 'docker', title: 'Docker' }], mentees: [] },
      }),
    );
    expect(html).toContain('Mentee của tôi');
    expect(html).toContain('href="/review?myMentees=1"');
    expect(html).toContain('Lộ trình');
  });
});
