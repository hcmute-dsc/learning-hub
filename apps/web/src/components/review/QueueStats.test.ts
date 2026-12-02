import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QueueStats } from './QueueStats';

const baseStats = {
  waiting: 3,
  claimed: 1,
  overTarget: 0,
  oldestHoursWaiting: 4,
};

describe('QueueStats', () => {
  it('uses a 4-column desktop grid when the mentor has no mentees (#218)', () => {
    const html = renderToStaticMarkup(
      createElement(QueueStats, { stats: { ...baseStats, inactiveMentees: null } }),
    );
    expect(html).toContain('lg:grid-cols-4');
    expect(html).not.toContain('lg:grid-cols-5');
  });

  it('uses a 5-column desktop grid when the inactive-mentees tile is shown', () => {
    const html = renderToStaticMarkup(
      createElement(QueueStats, { stats: { ...baseStats, inactiveMentees: 0 } }),
    );
    expect(html).toContain('lg:grid-cols-5');
    expect(html).not.toContain('lg:grid-cols-4');
  });
});
