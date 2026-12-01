import { describe, expect, it } from 'vitest';
import type { TrackDownloadsView } from '@hub/shared';
import {
  bundleHref,
  downloadFilePath,
  downloadFileUrl,
  downloadHref,
  downloadLinks,
  downloadViewerHref,
  downloadZipUrl,
  findDownloadFile,
  formatBytes,
  joinPathParam,
} from './downloads';

const view: TrackDownloadsView = {
  track: { slug: 'sql-30-days', title: 'SQL 30 ngày' },
  bundles: [
    {
      slug: 'setup',
      title: 'Bộ file cài đặt',
      size: 30,
      files: [
        { path: 'docker-compose.yml', size: 10, text: true },
        { path: 'setup/data/dữ liệu.csv', size: 20, text: false },
      ],
    },
    {
      slug: 'extra',
      title: 'Thêm',
      size: 5,
      files: [{ path: 'setup/data/more.csv', size: 5, text: true }],
    },
  ],
};

describe('download URLs', () => {
  it('builds the zip, file and viewer URLs with encoded paths', () => {
    expect(downloadZipUrl('sql-30-days', 'setup')).toBe(
      '/api/v1/tracks/sql-30-days/downloads/setup.zip',
    );
    expect(downloadFilePath('sql-30-days', 'setup', 'setup/data/dữ liệu.csv')).toBe(
      '/tracks/sql-30-days/downloads/setup/files/setup/data/d%E1%BB%AF%20li%E1%BB%87u.csv',
    );
    expect(downloadFileUrl('sql-30-days', 'setup', 'docker-compose.yml', { download: true })).toBe(
      '/api/v1/tracks/sql-30-days/downloads/setup/files/docker-compose.yml?download=1',
    );
    expect(downloadViewerHref('sql-30-days', 'setup', 'setup/a b.sql')).toBe(
      '/tracks/sql-30-days/downloads/setup/setup/a%20b.sql',
    );
    expect(bundleHref('sql-30-days', 'setup')).toBe('/tracks/sql-30-days/setup#tai-ve-setup');
  });
});

describe('formatBytes', () => {
  it('reads like a file manager, with a Vietnamese decimal comma', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(200 * 1024)).toBe('200 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
  });
});

describe('downloadLinks + downloadHref', () => {
  const links = downloadLinks('tracks/sql-30-days/track.yaml', view);

  it('maps repo paths of bundle files to the viewer', () => {
    expect(downloadHref('tracks/sql-30-days/docker-compose.yml', links)).toBe(
      '/tracks/sql-30-days/downloads/setup/docker-compose.yml',
    );
    expect(downloadHref('tracks/sql-30-days/setup/data/more.csv', links)).toBe(
      '/tracks/sql-30-days/downloads/extra/setup/data/more.csv',
    );
  });

  it('maps a folder to the first bundle that has files in it', () => {
    expect(downloadHref('tracks/sql-30-days/setup', links)).toBe(
      '/tracks/sql-30-days/setup#tai-ve-setup',
    );
    expect(downloadHref('tracks/sql-30-days/setup/data', links)).toBe(
      '/tracks/sql-30-days/setup#tai-ve-setup',
    );
  });

  it('is null for anything else', () => {
    expect(downloadHref('tracks/sql-30-days/track.yaml', links)).toBeNull();
    expect(downloadHref('tracks/sql-30-days', links)).toBeNull();
    expect(downloadHref('tracks/other/docker-compose.yml', links)).toBeNull();
  });
});

describe('findDownloadFile', () => {
  it('finds a file of a bundle by its exact path', () => {
    expect(findDownloadFile(view, 'setup', 'docker-compose.yml')?.file.size).toBe(10);
    expect(findDownloadFile(view, 'extra', 'docker-compose.yml')).toBeNull();
    expect(findDownloadFile(view, 'nope', 'docker-compose.yml')).toBeNull();
  });
});

describe('joinPathParam', () => {
  it('joins catch-all segments and decodes them once', () => {
    expect(joinPathParam(['setup', 'data', 'd%E1%BB%AF%20li%E1%BB%87u.csv'])).toBe(
      'setup/data/dữ liệu.csv',
    );
    expect(joinPathParam(['100%.sql'])).toBe('100%.sql');
  });
});
