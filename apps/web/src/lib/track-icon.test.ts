import { describe, expect, it } from 'vitest';
import { trackIconLabel, trackVisual } from './track-icon';

describe('trackIconLabel', () => {
  it('uses a known tag first', () => {
    expect(trackIconLabel({ title: 'Anything', tags: ['postgresql'] })).toBe('SQL');
  });

  it('finds a known topic in the title when there are no tags', () => {
    expect(trackIconLabel({ title: '30 ngày học SQL' })).toBe('SQL');
    expect(trackIconLabel({ title: 'Làm quen Git & GitHub' })).toBe('Git');
  });

  it('shows DA for the Discord track, from its tags or its title', () => {
    expect(
      trackIconLabel({ title: 'Tự động hoá với Discord', tags: ['discord', 'webhook', 'oauth2'] }),
    ).toBe('DA');
    expect(trackIconLabel({ title: 'Tự động hoá với Discord' })).toBe('DA');
  });

  it('shows CI for the GitHub Actions and Docker track, from its tags or its title', () => {
    const title = 'GitHub Actions và Docker: từ portfolio đến pipeline';
    expect(trackIconLabel({ title, tags: ['github-actions', 'docker', 'docker-compose'] })).toBe(
      'CI',
    );
    expect(trackIconLabel({ title })).toBe('CI');
  });

  it('still matches a single word when the pair is unknown', () => {
    expect(trackIconLabel({ title: 'GitHub cho người mới' })).toBe('Git');
  });

  it('falls back to the first letters of the first two words', () => {
    expect(trackIconLabel({ title: 'Thuật toán cơ bản' })).toBe('TT');
  });
});

describe('trackVisual', () => {
  it('assigns distinct semantic tones per track family', () => {
    expect(trackVisual({ title: '30 ngày học SQL', tags: ['sql'] })).toEqual({
      label: 'SQL',
      tone: 'info',
    });
    expect(trackVisual({ title: 'Tự động hóa với Discord', tags: ['discord'] })).toEqual({
      label: 'BOT',
      tone: 'brand',
    });
    expect(
      trackVisual({ title: 'GitHub Actions và Docker', tags: ['github-actions', 'docker'] }),
    ).toEqual({
      label: 'CI/CD',
      tone: 'brand',
    });
    expect(trackVisual({ title: 'GitHub Actions cơ bản', tags: ['github-actions'] })).toEqual({
      label: 'GHA',
      tone: 'success',
    });
    expect(trackVisual({ title: 'Docker cơ bản', tags: ['docker'], level: 'beginner' })).toEqual({
      label: 'DKR',
      tone: 'info',
    });
    expect(
      trackVisual({ title: 'Docker nâng cao', tags: ['docker'], level: 'intermediate' }),
    ).toEqual({
      label: 'DKR+',
      tone: 'warning',
    });
  });

  it('falls back to neutral tone for unknown topics', () => {
    expect(trackVisual({ title: 'Thuật toán cơ bản' })).toEqual({
      label: 'TT',
      tone: 'neutral',
    });
  });
});
