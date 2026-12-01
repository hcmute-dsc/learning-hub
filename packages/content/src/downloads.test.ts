import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkBundleSize,
  checkDownloadPath,
  DOWNLOAD_LIMITS,
  isTextFile,
  resolveDownloadPaths,
  toDownloadFile,
  wantedDownloadFiles,
} from './downloads';
import { listDirectory, readDirectory } from './read-directory';

const DIR = 'tracks/sql-30-days';
const REPO = [
  `${DIR}/track.yaml`,
  `${DIR}/docker-compose.yml`,
  `${DIR}/setup/01-schema.sql`,
  `${DIR}/setup/data/orders.csv`,
  `${DIR}/setup/data/.gitkeep`,
  `${DIR}/setup/.gitignore`,
  `${DIR}/setup-notes.md`,
  'tracks/other/secret.sql',
];

describe('checkDownloadPath', () => {
  it('accepts files and folders inside the track', () => {
    expect(checkDownloadPath('docker-compose.yml')).toBeNull();
    expect(checkDownloadPath('setup/')).toBeNull();
    expect(checkDownloadPath('setup/data/orders.csv')).toBeNull();
  });

  it.each([
    ['../other/secret.sql', 'inside the track'],
    ['setup/../../other', 'inside the track'],
    ['./setup', 'inside the track'],
    ['setup//x.sql', 'inside the track'],
    ['/etc/passwd', 'relative'],
    ['C:/Windows', 'relative'],
    ['setup\\x.sql', 'use /'],
  ])('rejects %s', (path, fragment) => {
    expect(checkDownloadPath(path)).toContain(fragment);
  });
});

describe('resolveDownloadPaths', () => {
  it('takes files and every file of a folder, without git placeholders, sorted', () => {
    const { files, problems } = resolveDownloadPaths(DIR, ['setup/', 'docker-compose.yml'], REPO);
    expect(problems).toEqual([]);
    expect(files).toEqual(['docker-compose.yml', 'setup/01-schema.sql', 'setup/data/orders.csv']);
  });

  it('reads a folder without the trailing slash, and not a file that only shares the prefix', () => {
    expect(resolveDownloadPaths(DIR, ['setup'], REPO).files).toEqual([
      'setup/01-schema.sql',
      'setup/data/orders.csv',
    ]);
  });

  it('lists a file named twice once', () => {
    const { files } = resolveDownloadPaths(DIR, ['setup/', 'setup/01-schema.sql'], REPO);
    expect(files).toHaveLength(2);
  });

  it('never leaves the track folder', () => {
    const { files, problems } = resolveDownloadPaths(DIR, ['../other/secret.sql'], REPO);
    expect(files).toEqual([]);
    expect(problems[0]).toContain('inside the track folder');
  });

  it('reports missing paths (and symlinks, which sources do not list)', () => {
    const { problems } = resolveDownloadPaths(DIR, ['missing.sql', 'nope/'], REPO);
    expect(problems).toEqual([
      '"missing.sql" does not exist in tracks/sql-30-days/ (symlinks are not read)',
      '"nope/" does not exist in tracks/sql-30-days/ (symlinks are not read)',
    ]);
  });

  it('reports a bundle with only placeholders as empty', () => {
    const repo = [`${DIR}/empty/.gitkeep`];
    expect(resolveDownloadPaths(DIR, ['empty/'], repo).problems).toEqual([
      'has no files to download',
    ]);
  });

  it('refuses mentor notes, which only mentors may see', () => {
    const repo = [`${DIR}/modules/m/exercises/e/mentor-notes.md`, `${DIR}/modules/m/x.sql`];
    const { files, problems } = resolveDownloadPaths(DIR, ['modules/'], repo);
    expect(files).toEqual(['modules/m/x.sql']);
    expect(problems[0]).toContain('mentor-notes.md');
  });

  it('allows at most 200 files per bundle', () => {
    const repo = Array.from({ length: 201 }, (_, i) => `${DIR}/many/${i}.csv`);
    const { problems } = resolveDownloadPaths(DIR, ['many/'], repo);
    expect(problems).toEqual(['has 201 files; at most 200 per bundle']);
  });
});

describe('wantedDownloadFiles', () => {
  const trackYaml = (downloads: string) => `uid: x\nslug: sql-30-days\n${downloads}`;

  it('lists the repo paths every bundle needs', () => {
    const files = new Map([
      [
        `${DIR}/track.yaml`,
        trackYaml(
          'downloads:\n  - slug: setup\n    title: Setup\n    paths: [docker-compose.yml, setup/]\n',
        ),
      ],
    ]);
    expect(wantedDownloadFiles(files, REPO)).toEqual([
      `${DIR}/docker-compose.yml`,
      `${DIR}/setup/01-schema.sql`,
      `${DIR}/setup/data/orders.csv`,
    ]);
  });

  it('skips tracks without downloads, broken YAML and bundles over the file limit', () => {
    const many = Array.from({ length: 201 }, (_, i) => `${DIR}/many/${i}.csv`);
    const files = new Map([
      [
        `${DIR}/track.yaml`,
        trackYaml('downloads:\n  - slug: a\n    title: A\n    paths: [many/]\n'),
      ],
      ['tracks/b/track.yaml', 'slug: b\n'],
      ['tracks/c/track.yaml', 'downloads: [oops\n'],
    ]);
    expect(wantedDownloadFiles(files, [...REPO, ...many])).toEqual([]);
  });
});

describe('isTextFile', () => {
  const utf8 = (text: string) => new TextEncoder().encode(text);

  it('is true for UTF-8 text, Vietnamese included', () => {
    expect(isTextFile(utf8('SELECT * FROM khách_hàng;\n'))).toBe(true);
    expect(isTextFile(new Uint8Array())).toBe(true);
  });

  it('is false for UTF-16 (NUL bytes) and invalid UTF-8', () => {
    const utf16 = new Uint8Array([0xff, 0xfe, 0x69, 0x00, 0x64, 0x00]);
    expect(isTextFile(utf16)).toBe(false);
    expect(isTextFile(new Uint8Array([0xc3, 0x28]))).toBe(false);
  });
});

describe('checkBundleSize', () => {
  const file = (path: string, size: number) => toDownloadFile(path, new Uint8Array(size));

  it('accepts a file of exactly 1 MB', () => {
    expect(checkBundleSize([file('a.csv', DOWNLOAD_LIMITS.fileBytes)])).toEqual([]);
  });

  it('rejects a file over 1 MB and a bundle over 10 MB', () => {
    const big = file('big.csv', DOWNLOAD_LIMITS.fileBytes + 1);
    expect(checkBundleSize([big])).toEqual(['big.csv is 1.0 MB; at most 1 MB per file']);
    const eleven = Array.from({ length: 11 }, (_, i) =>
      file(`${i}.csv`, DOWNLOAD_LIMITS.fileBytes),
    );
    expect(checkBundleSize(eleven)).toEqual(['is 11.0 MB in total; at most 10 MB per bundle']);
  });
});

describe('toDownloadFile', () => {
  it('keeps the bytes and records size, sha256 and whether it is text', () => {
    const bytes = new TextEncoder().encode('abc');
    expect(toDownloadFile('a.txt', bytes)).toEqual({
      path: 'a.txt',
      size: 3,
      sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      text: true,
      bytes,
    });
  });
});

describe('listDirectory + downloads on content-example', () => {
  it('lists hidden files like GitHub does, and the bundle still skips .gitkeep', () => {
    const root = join(__dirname, '..', '..', '..', 'content-example');
    const paths = listDirectory(root);
    expect(paths).toContain('tracks/sql-sample/setup/.gitkeep');
    expect([...readDirectory(root).keys()].some((p) => p.includes('/.'))).toBe(false);
    const { files } = resolveDownloadPaths('tracks/sql-sample', ['setup/'], paths);
    expect(files).not.toContain('setup/.gitkeep');
  });
});
