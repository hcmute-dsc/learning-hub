import { describe, expect, it } from 'vitest';
import { canEditOnGitHub } from '@hub/shared';
import { downloadLinks } from '@/components/track/downloads';
import {
  editOnGitHubUrl,
  exerciseStatementOrigin,
  githubBlobUrl,
  isGithubRepo,
  resolvePosix,
  rewriteContentUrl,
  trackContentLinks,
  type ContentOrigin,
} from './content-url';

const origin: ContentOrigin = {
  repo: 'hcmute-dsc/learning-content',
  commitSha: 'abc123',
  path: 'tracks/git/modules/basics/lessons/intro.md',
};

describe('resolvePosix', () => {
  it('resolves relative to the folder of the file', () => {
    expect(resolvePosix('a/b/c.md', 'img/x.png')).toBe('a/b/img/x.png');
    expect(resolvePosix('a/b/c.md', './x.png')).toBe('a/b/x.png');
    expect(resolvePosix('a/b/c.md', '../x.png')).toBe('a/x.png');
  });

  it('treats a leading slash as the repo root', () => {
    expect(resolvePosix('a/b/c.md', '/assets/x.png')).toBe('assets/x.png');
  });

  it('never climbs above the repo root', () => {
    expect(resolvePosix('a/c.md', '../../../x.png')).toBe('x.png');
  });
});

describe('rewriteContentUrl', () => {
  it('sends images to raw.githubusercontent.com at the commit', () => {
    expect(rewriteContentUrl('../assets/diagram.png', 'image', origin)).toBe(
      'https://raw.githubusercontent.com/hcmute-dsc/learning-content/abc123/tracks/git/modules/basics/assets/diagram.png',
    );
  });

  it('sends other links to github.com/blob and keeps query and hash', () => {
    expect(rewriteContentUrl('next.md#step-2', 'link', origin)).toBe(
      'https://github.com/hcmute-dsc/learning-content/blob/abc123/tracks/git/modules/basics/lessons/next.md#step-2',
    );
  });

  it('keeps the dark/light-mode marker on images', () => {
    expect(rewriteContentUrl('logo.png#gh-dark-mode-only', 'image', origin)).toMatch(
      /lessons\/logo\.png#gh-dark-mode-only$/,
    );
  });

  it('keeps absolute URLs, anchors and mailto links', () => {
    for (const url of ['https://x.dev/a', '//cdn.x/a.png', '#heading', 'mailto:a@b.c', '']) {
      expect(rewriteContentUrl(url, 'link', origin)).toBe(url);
    }
  });

  it('sends images of a local folder to the API, keeping the mode marker', () => {
    const local = { ...origin, repo: 'local:D:/repos/learning-hub-content' };
    expect(
      rewriteContentUrl('../../../assets/img/sơ đồ.png#gh-dark-mode-only', 'image', local),
    ).toBe(
      '/api/v1/local-content/tracks/git/assets/img/s%C6%A1%20%C4%91%E1%BB%93.png#gh-dark-mode-only',
    );
  });

  it('keeps links of a local folder, and everything when the origin is missing', () => {
    const local = { ...origin, repo: 'local:content-example' };
    expect(rewriteContentUrl('next.md', 'link', local)).toBe('next.md');
    expect(rewriteContentUrl('a.png', 'image', null)).toBe('a.png');
  });
});

describe('githubBlobUrl / isGithubRepo', () => {
  it('builds the edit link only for owner/repo', () => {
    expect(githubBlobUrl(origin)).toBe(
      'https://github.com/hcmute-dsc/learning-content/blob/abc123/tracks/git/modules/basics/lessons/intro.md',
    );
    expect(githubBlobUrl({ ...origin, repo: 'local:content-example' })).toBeNull();
    expect(isGithubRepo('owner/repo/extra')).toBe(false);
    // `.` and `..` would walk up a URL path (learning-hub#124 review)
    expect(isGithubRepo('owner/..')).toBe(false);
    expect(isGithubRepo('owner/.')).toBe(false);
    expect(isGithubRepo('-owner/repo')).toBe(false);
    expect(isGithubRepo('hcmute-dsc/learning-hub-track-sql.v2')).toBe(true);
  });
});

describe('canEditOnGitHub (learning-hub#122)', () => {
  it('shows the edit link to admins, mentors and content maintainers only', () => {
    expect(canEditOnGitHub(['member', 'admin'])).toBe(true);
    expect(canEditOnGitHub(['member', 'mentor'])).toBe(true);
    expect(canEditOnGitHub(['member', 'content_maintainer'])).toBe(true);
    expect(canEditOnGitHub(['member'])).toBe(false);
    expect(canEditOnGitHub([])).toBe(false);
  });
});

describe('editOnGitHubUrl', () => {
  const origin = { repo: 'hcmute-dsc/learning-hub-track-sql', commitSha: 'abc123', path: 'a/b.md' };

  it('links staff to the file at the published commit', () => {
    expect(editOnGitHubUrl(origin, ['member', 'mentor'])).toBe(
      'https://github.com/hcmute-dsc/learning-hub-track-sql/blob/abc123/a/b.md',
    );
  });

  it('gives nothing to members, guests and local content', () => {
    expect(editOnGitHubUrl(origin, ['member'])).toBeNull();
    expect(editOnGitHubUrl(origin, undefined)).toBeNull();
    expect(editOnGitHubUrl({ ...origin, repo: 'local:content-example' }, ['admin'])).toBeNull();
  });
});

describe('rewriteContentUrl with track downloads (learning-hub#170)', () => {
  const lesson: ContentOrigin = {
    repo: 'hcmute-dsc/learning-hub-track-sql-30-days',
    commitSha: 'abc123',
    path: 'tracks/sql-30-days/modules/00-start/lessons/01-intro.md',
  };
  const links = downloadLinks('tracks/sql-30-days/track.yaml', {
    track: { slug: 'sql-30-days', title: 'SQL' },
    bundles: [
      {
        slug: 'setup',
        title: 'Bộ file',
        size: 3,
        files: [
          { path: 'docker-compose.yml', size: 1, text: true },
          { path: 'setup/01-schema.sql', size: 2, text: true },
        ],
      },
    ],
  });

  it('sends a relative link to a bundle file to the hub viewer', () => {
    expect(rewriteContentUrl('../../../docker-compose.yml', 'link', lesson, links)).toBe(
      '/tracks/sql-30-days/downloads/setup/docker-compose.yml',
    );
    expect(rewriteContentUrl('../../../setup/01-schema.sql#L3', 'link', lesson, links)).toBe(
      '/tracks/sql-30-days/downloads/setup/setup/01-schema.sql',
    );
  });

  it('sends a link to a bundle folder to the bundle card on "Cài đặt"', () => {
    expect(rewriteContentUrl('../../../setup/', 'link', lesson, links)).toBe(
      '/tracks/sql-30-days/setup#tai-ve-setup',
    );
  });

  it('works for local content too, where other links are kept', () => {
    const local = { ...lesson, repo: 'local:content-example' };
    expect(rewriteContentUrl('../../../docker-compose.yml', 'link', local, links)).toBe(
      '/tracks/sql-30-days/downloads/setup/docker-compose.yml',
    );
    expect(rewriteContentUrl('other.md', 'link', local, links)).toBe('other.md');
  });

  it('leaves images, other files and absolute URLs as before', () => {
    expect(rewriteContentUrl('../../../setup/01-schema.sql', 'image', lesson, links)).toBe(
      'https://raw.githubusercontent.com/hcmute-dsc/learning-hub-track-sql-30-days/abc123/tracks/sql-30-days/setup/01-schema.sql',
    );
    expect(rewriteContentUrl('02-select.md', 'link', lesson, links)).toBe(
      'https://github.com/hcmute-dsc/learning-hub-track-sql-30-days/blob/abc123/tracks/sql-30-days/modules/00-start/lessons/02-select.md',
    );
    expect(rewriteContentUrl('https://x.dev/setup/', 'link', lesson, links)).toBe(
      'https://x.dev/setup/',
    );
  });
});

describe('rewriteContentUrl with internal trackLinks (learning-hub#194, #209)', () => {
  const track = {
    slug: 'sql-30-days',
    source: {
      repo: 'hcmute-dsc/learning-hub-track-sql-30-days',
      commitSha: '75813568',
      path: 'tracks/sql-30-days/track.yaml',
    },
    docs: { setup: true, resources: true },
    hasGlossary: true,
    modules: [
      {
        lessons: [
          {
            id: 'lesson-01',
            sourcePath: 'tracks/sql-30-days/modules/01-foundations/lessons/01-intro.md',
          },
          {
            id: 'lesson-15',
            sourcePath: 'tracks/sql-30-days/modules/03-database-objects/lessons/15-index.md',
          },
        ],
        exercises: [
          {
            id: 'ex-01',
            sourcePath:
              'tracks/sql-30-days/modules/01-foundations/exercises/01-intro/exercise.yaml',
          },
        ],
      },
    ],
  };

  it('rewrites relative links between lessons to /lessons/:id while keeping anchors (#209)', () => {
    const map = trackContentLinks(track);
    const day20: ContentOrigin = {
      ...track.source,
      path: 'tracks/sql-30-days/modules/04-perf/lessons/20-explain.md',
    };
    expect(
      rewriteContentUrl(
        '../../03-database-objects/lessons/15-index.md#btree',
        'link',
        day20,
        null,
        map,
      ),
    ).toBe('/lessons/lesson-15#btree');
  });

  it('resolves relative lesson and setup links inside exercise statements (#194)', () => {
    const map = trackContentLinks(track);
    const origin = exerciseStatementOrigin(track, 'ex-01');
    expect(origin?.path).toBe(
      'tracks/sql-30-days/modules/01-foundations/exercises/01-intro/statement.md',
    );
    expect(
      rewriteContentUrl('../../lessons/01-intro.md#c%C3%A2u-select', 'link', origin, null, map),
    ).toBe('/lessons/lesson-01#c%C3%A2u-select');
    expect(rewriteContentUrl('../../../../docs/setup.md', 'link', origin, null, map)).toBe(
      '/tracks/sql-30-days/setup',
    );
    expect(rewriteContentUrl('../01-intro/statement.md', 'link', origin, null, map)).toBe(
      '/exercises/ex-01',
    );
  });
});
