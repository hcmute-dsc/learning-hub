import { describe, expect, it } from 'vitest';
import { MAX_TAG_FILTERS, type TrackProgress, type TrackSummary } from '@hub/shared';
import {
  hasFilters,
  isStarterTrack,
  parseFilters,
  progressBySlug,
  sortTracksForCatalog,
  tagLabel,
  toggleTagHref,
  tracksQuery,
  visibleTrackTags,
} from './catalog';

describe('parseFilters', () => {
  it('keeps a search, a known level and a tag', () => {
    expect(parseFilters({ q: ' sql ', level: 'beginner', tag: 'database' })).toEqual({
      q: 'sql',
      level: 'beginner',
      tags: ['database'],
    });
  });

  it('reads a repeated ?tag= as a list, trimmed, without blanks or repeats', () => {
    expect(parseFilters({ tag: [' sql', 'git', '', 'sql'] }).tags).toEqual(['sql', 'git']);
  });

  it('keeps at most MAX_TAG_FILTERS tags', () => {
    const tag = Array.from({ length: MAX_TAG_FILTERS + 3 }, (_, i) => `t${i}`);
    expect(parseFilters({ tag }).tags).toHaveLength(MAX_TAG_FILTERS);
  });

  it('drops an empty search and an unknown level', () => {
    expect(parseFilters({ q: '  ', level: 'expert' })).toEqual({
      q: undefined,
      level: undefined,
      tags: [],
    });
    expect(parseFilters({})).toEqual({ q: undefined, level: undefined, tags: [] });
  });
});

describe('tracksQuery', () => {
  it('only includes the filters that are set, one tag= per tag', () => {
    expect(tracksQuery({ tags: [] })).toBe('');
    expect(tracksQuery({ q: 'git', level: 'advanced', tags: [] })).toBe('q=git&level=advanced');
    expect(tracksQuery({ level: 'beginner', tags: ['sql', 'c#'] })).toBe(
      'level=beginner&tag=sql&tag=c%23',
    );
  });
});

describe('hasFilters', () => {
  it('is true when any of search, level or tags is set', () => {
    expect(hasFilters({ tags: [] })).toBe(false);
    expect(hasFilters({ q: 'sql', tags: [] })).toBe(true);
    expect(hasFilters({ level: 'beginner', tags: [] })).toBe(true);
    expect(hasFilters({ tags: ['git'] })).toBe(true);
  });
});

describe('toggleTagHref', () => {
  it('adds a tag and keeps the other filters', () => {
    expect(toggleTagHref({ q: 'join', level: 'beginner', tags: ['sql'] }, 'git')).toBe(
      '/tracks?q=join&level=beginner&tag=sql&tag=git',
    );
  });

  it('removes a selected tag, back to /tracks when nothing is left', () => {
    expect(toggleTagHref({ tags: ['sql', 'git'] }, 'sql')).toBe('/tracks?tag=git');
    expect(toggleTagHref({ tags: ['sql'] }, 'sql')).toBe('/tracks');
  });
});

describe('progressBySlug', () => {
  it('maps slugs to percent, completed tracks to 100', () => {
    const base = { lessons: { done: 0, total: 0 }, exercises: { done: 0, total: 0 } };
    const map = progressBySlug([
      { ...base, slug: 'sql', status: 'active', percent: 40 },
      { ...base, slug: 'git', status: 'completed', percent: 95 },
    ] as TrackProgress[]);
    expect(map.get('sql')).toBe(40);
    expect(map.get('git')).toBe(100);
    expect(map.has('docker')).toBe(false);
  });
});

describe('visibleTrackTags & tagLabel (#266)', () => {
  it('caps tags at 2 by default and keeps selected tags visible first', () => {
    expect(visibleTrackTags(['discord', 'webhook', 'http', 'json', 'oauth2'], [])).toEqual({
      visible: ['discord', 'webhook'],
      hiddenCount: 3,
    });
    expect(visibleTrackTags(['discord', 'webhook', 'http', 'json', 'oauth2'], ['oauth2'])).toEqual({
      visible: ['oauth2', 'discord'],
      hiddenCount: 3,
    });
    expect(visibleTrackTags(['sql', 'postgresql'], [])).toEqual({
      visible: ['sql', 'postgresql'],
      hiddenCount: 0,
    });
  });

  it('translates common English tag slugs into clean Vietnamese/standard labels', () => {
    expect(tagLabel('database')).toBe('Cơ sở dữ liệu');
    expect(tagLabel('github-actions')).toBe('GitHub Actions');
    expect(tagLabel('custom-tag')).toBe('custom-tag');
  });
});

describe('isStarterTrack & sortTracksForCatalog (#266)', () => {
  const mk = (slug: string, level: TrackSummary['level'], tags: string[] = []): TrackSummary => ({
    id: slug,
    slug,
    title: slug,
    summary: null,
    level,
    tags,
    estHours: 10,
    language: 'vi',
    lessonCount: 5,
    exerciseCount: 5,
  });

  it('identifies beginner tracks without prerequisites and sorts them first when unfiltered', () => {
    const prereqs = new Set(['docker-basics']);
    const docker = mk('docker-basics', 'beginner', ['docker']);
    const sql = mk('sql-30-days', 'beginner', ['sql']);
    const adv = mk('docker-advanced', 'advanced', ['docker']);

    expect(isStarterTrack(sql, prereqs)).toBe(true);
    expect(isStarterTrack(docker, prereqs)).toBe(false);
    expect(isStarterTrack(adv, prereqs)).toBe(false);

    expect(
      sortTracksForCatalog([docker, adv, sql], { tags: [] }, prereqs).map((t) => t.slug),
    ).toEqual(['sql-30-days', 'docker-basics', 'docker-advanced']);
    // Keeps backend relevance order when filtered
    expect(
      sortTracksForCatalog([docker, sql], { q: 'd', tags: [] }, prereqs).map((t) => t.slug),
    ).toEqual(['docker-basics', 'sql-30-days']);
  });
});
