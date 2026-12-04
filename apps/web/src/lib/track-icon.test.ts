import { describe, expect, it } from 'vitest';
import { trackIconLabel, trackLevelMark, trackVisual } from './track-icon';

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
      trackIconLabel({ title: 'Tự động hóa với Discord', tags: ['discord', 'webhook', 'oauth2'] }),
    ).toBe('DA');
    expect(trackIconLabel({ title: 'Tự động hóa với Discord' })).toBe('DA');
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
      levelMark: null,
    });
    expect(trackVisual({ title: 'Tự động hóa với Discord', tags: ['discord'] })).toMatchObject({
      label: 'BOT',
      tone: 'brand',
    });
    expect(
      trackVisual({ title: 'GitHub Actions và Docker', tags: ['github-actions', 'docker'] }),
    ).toMatchObject({ label: 'CI/CD', tone: 'brand' });
    expect(trackVisual({ title: 'GitHub Actions cơ bản', tags: ['github-actions'] })).toMatchObject(
      { label: 'GHA', tone: 'success' },
    );
    expect(trackVisual({ title: 'Docker cơ bản', tags: ['docker'] })).toMatchObject({
      label: 'DKR',
      tone: 'warning',
    });
  });

  it('falls back to neutral tone for unknown topics', () => {
    expect(trackVisual({ title: 'Thuật toán cơ bản' })).toEqual({
      label: 'TT',
      tone: 'neutral',
      levelMark: null,
    });
  });

  // learning-hub#317: tracks of one topic keep one tone and label, the level digit
  // tells them apart (titles, tags and levels as in each track.yaml).
  it('keeps one tone per topic and writes the level as a digit', () => {
    const sql = [
      { title: 'SQL cơ bản: truy vấn dữ liệu', tags: ['sql'], level: 'beginner' },
      { title: 'SQL trung cấp', tags: ['sql', 'postgresql'], level: 'intermediate' },
      { title: 'SQL trong thực tế', tags: ['sql', 'postgresql'], level: 'advanced' },
    ].map(trackVisual);
    expect(sql).toEqual([
      { label: 'SQL', tone: 'info', levelMark: '1' },
      { label: 'SQL', tone: 'info', levelMark: '2' },
      { label: 'SQL', tone: 'info', levelMark: '3' },
    ]);

    const docker = [
      { title: 'Docker và Compose cơ bản', tags: ['docker'], level: 'beginner' },
      { title: 'Docker nâng cao', tags: ['docker'], level: 'intermediate' },
      { title: 'Docker: phát hành image', tags: ['docker'], level: 'advanced' },
    ].map(trackVisual);
    expect(docker).toEqual([
      { label: 'DKR', tone: 'warning', levelMark: '1' },
      { label: 'DKR', tone: 'warning', levelMark: '2' },
      { label: 'DKR', tone: 'warning', levelMark: '3' },
    ]);
  });

  it('gives SQL and Docker different tones, so the topics stay apart at every level', () => {
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      expect(trackVisual({ title: 'SQL', tags: ['sql'], level }).tone).not.toBe(
        trackVisual({ title: 'Docker', tags: ['docker'], level }).tone,
      );
    }
  });
});

describe('trackLevelMark', () => {
  it('maps the track.yaml levels to 1, 2 and 3', () => {
    expect(trackLevelMark('beginner')).toBe('1');
    expect(trackLevelMark('intermediate')).toBe('2');
    expect(trackLevelMark('advanced')).toBe('3');
  });

  it('shows no digit when the level is missing or unknown', () => {
    expect(trackLevelMark(null)).toBeNull();
    expect(trackLevelMark(undefined)).toBeNull();
    expect(trackLevelMark('expert')).toBeNull();
    expect(trackLevelMark('toString')).toBeNull();
  });
});
