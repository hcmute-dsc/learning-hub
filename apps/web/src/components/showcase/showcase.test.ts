import { describe, expect, it } from 'vitest';
import type { ShowcaseCohortOption, ShowcaseEntry } from '@hub/shared';
import {
  certificateShowcaseHref,
  checkShowcaseForm,
  cohortChoices,
  cohortLabel,
  formValuesFrom,
  linkLabel,
  memberShowcaseHref,
  parseShowcaseFilter,
  showcaseHref,
  showcaseSearch,
  withCohort,
  withTrack,
} from './showcase';

const COHORTS: ShowcaseCohortOption[] = [
  { code: 'web-k2', title: 'Web khóa 2', trackSlug: 'web' },
  { code: 'sql-k1', title: 'SQL khóa 1', trackSlug: 'sql' },
];
const TRACKS = [
  { slug: 'web', title: 'Web cơ bản' },
  { slug: 'sql', title: 'SQL 30 ngày' },
];

const ENTRY: ShowcaseEntry = {
  id: 'e1',
  member: { id: 'u1', githubLogin: 'alice', displayName: 'Alice', avatarUrl: null },
  track: { slug: 'web', title: 'Web cơ bản' },
  exercise: { id: 'x1', title: 'Dự án cuối khóa' },
  title: 'Shop sách',
  description: 'Web bán sách cũ cho sinh viên',
  repoUrl: 'https://github.com/alice/shop/pull/2',
  demoUrl: 'https://shop.example.com',
  publishedAt: '2026-12-01T03:00:00.000Z',
  canRemove: true,
};

describe('parseShowcaseFilter', () => {
  it('keeps valid filters and the "-" cohort', () => {
    expect(parseShowcaseFilter({ track: 'web', cohort: 'web-k2', member: 'alice' })).toEqual({
      track: 'web',
      cohort: 'web-k2',
      member: 'alice',
    });
    expect(parseShowcaseFilter({ cohort: '-' }).cohort).toBe('-');
  });

  it('drops malformed values instead of failing the page', () => {
    expect(parseShowcaseFilter({ track: 'Web Cơ Bản', cohort: 'a b', member: 'a b' })).toEqual({
      track: undefined,
      cohort: undefined,
      member: undefined,
    });
    expect(parseShowcaseFilter({ track: ['sql', 'web'] }).track).toBe('sql');
  });
});

describe('showcaseSearch / showcaseHref', () => {
  it('writes only the chosen filters', () => {
    expect(showcaseSearch({})).toBe('');
    expect(showcaseHref({})).toBe('/showcase');
    expect(showcaseHref({ track: 'web', cohort: '-', member: 'alice' })).toBe(
      '/showcase?track=web&cohort=-&member=alice',
    );
  });

  it('links a profile and a certificate to the member’s projects', () => {
    expect(memberShowcaseHref('alice')).toBe('/showcase?member=alice');
    expect(certificateShowcaseHref([ENTRY])).toBe('/showcase?track=web&member=alice');
    expect(certificateShowcaseHref([])).toBeNull();
  });
});

describe('cohort menu', () => {
  it('offers the cohorts of the chosen track, or all of them', () => {
    expect(cohortChoices(COHORTS, 'sql').map((c) => c.code)).toEqual(['sql-k1']);
    expect(cohortChoices(COHORTS, undefined)).toHaveLength(2);
  });

  it('names the track next to the cohort only when every track is listed', () => {
    expect(cohortLabel(COHORTS[0], TRACKS, false)).toBe('Web khóa 2 · Web cơ bản');
    expect(cohortLabel(COHORTS[0], TRACKS, true)).toBe('Web khóa 2');
  });

  it('drops a cohort of another track when the track changes, keeps "-"', () => {
    expect(withTrack({ cohort: 'web-k2' }, 'sql', COHORTS)).toEqual({
      track: 'sql',
      cohort: undefined,
    });
    expect(withTrack({ cohort: 'web-k2' }, 'web', COHORTS).cohort).toBe('web-k2');
    expect(withTrack({ cohort: '-' }, 'sql', COHORTS).cohort).toBe('-');
    expect(withTrack({ cohort: 'web-k2', member: 'alice' }, undefined, COHORTS)).toEqual({
      track: undefined,
      cohort: 'web-k2',
      member: 'alice',
    });
  });

  it('picks the cohort’s own track with the cohort', () => {
    expect(withCohort({ track: 'web' }, 'sql-k1', COHORTS)).toEqual({
      track: 'sql',
      cohort: 'sql-k1',
    });
    expect(withCohort({ track: 'web' }, '-', COHORTS)).toEqual({ track: 'web', cohort: '-' });
    expect(withCohort({ track: 'web', cohort: '-' }, undefined, COHORTS)).toEqual({
      track: 'web',
      cohort: undefined,
    });
  });
});

describe('linkLabel', () => {
  it('shows the host and path without the scheme', () => {
    expect(linkLabel('https://github.com/alice/shop/')).toBe('github.com/alice/shop');
    expect(linkLabel('https://shop.example.com')).toBe('shop.example.com');
    expect(linkLabel('not a url')).toBe('not a url');
  });
});

describe('showcase form', () => {
  it('starts empty, or from the published entry', () => {
    expect(formValuesFrom(null)).toEqual({ title: '', description: '', demoUrl: '' });
    expect(formValuesFrom(ENTRY)).toEqual({
      title: 'Shop sách',
      description: 'Web bán sách cũ cho sinh viên',
      demoUrl: 'https://shop.example.com',
    });
    expect(formValuesFrom({ ...ENTRY, demoUrl: null }).demoUrl).toBe('');
  });

  it('sends trimmed values and no demo link when it is empty', () => {
    expect(checkShowcaseForm({ title: ' Shop ', description: ' Bán sách ', demoUrl: '' })).toEqual({
      ok: true,
      data: { title: 'Shop', description: 'Bán sách', demoUrl: null },
    });
  });

  it('gives one plain message per wrong field', () => {
    const result = checkShowcaseForm({
      title: ' ',
      description: '',
      demoUrl: 'http://shop.example.com',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['demoUrl', 'description', 'title']);
    expect(result.errors.demoUrl).toMatch(/https:\/\//);
  });
});
