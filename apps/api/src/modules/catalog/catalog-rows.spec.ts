import type { LessonNode, TrackNode } from '@hub/content';
import { Prisma } from '@prisma/client';
import {
  downloadBlobRows,
  lessonRowData,
  STALE_HASH,
  trackRowData,
  trackSnapshotHash,
} from './catalog-rows';

const node: TrackNode = {
  uid: '00000000-0000-4000-8000-000000000001',
  slug: 'docker-basics',
  title: 'Docker cơ bản',
  summary: 'Đóng gói ứng dụng bằng `docker`.',
  language: 'vi',
  level: 'beginner',
  estHours: 20,
  tags: ['docker'],
  position: 3,
  status: 'active',
  outcomes: ['Viết Dockerfile cho một app nhỏ', 'Chạy nhiều container bằng `compose`'],
  maintainers: ['mentor-a'],
  license: 'CC-BY-4.0',
  starterRepo: null,
  prerequisites: [],
  setupMd: null,
  resourcesMd: null,
  glossary: null,
  downloads: null,
  sourcePath: 'tracks/docker-basics/track.yaml',
  hash: 'a'.repeat(64),
  modules: [],
};

describe('trackRowData', () => {
  // learning-hub#167: outcomes were parsed and hashed but never stored.
  it('writes the outcomes of track.yaml, in file order', () => {
    expect(trackRowData(node).outcomes).toEqual([
      'Viết Dockerfile cho một app nhỏ',
      'Chạy nhiều container bằng `compose`',
    ]);
  });

  it('keeps the other columns as before', () => {
    expect(trackRowData(node)).toMatchObject({
      slug: 'docker-basics',
      estHours: 20,
      tags: ['docker'],
      contentHash: 'a'.repeat(64),
      sourcePath: 'tracks/docker-basics/track.yaml',
      glossary: Prisma.DbNull,
    });
  });
});

describe('trackSnapshotHash', () => {
  it('keeps the stored hash of a track that has its outcomes', () => {
    expect(trackSnapshotHash({ contentHash: 'abc', outcomes: ['x'], maintainers: ['a'] })).toBe(
      'abc',
    );
  });

  it('reports a track stored before outcomes were kept as changed', () => {
    expect(
      trackSnapshotHash({ contentHash: 'a'.repeat(64), outcomes: [], maintainers: ['a'] }),
    ).toBe(STALE_HASH);
    expect(STALE_HASH).not.toMatch(/^[0-9a-f]{64}$/);
  });

  // learning-hub#337: without this, tracks synced before maintainers were stored would be
  // skipped as unchanged and never get their contributors.
  it('reports a track stored before maintainers were kept as changed', () => {
    expect(
      trackSnapshotHash({ contentHash: 'a'.repeat(64), outcomes: ['x'], maintainers: [] }),
    ).toBe(STALE_HASH);
  });
});

describe('trackRowData maintainers (learning-hub#337)', () => {
  it('writes the maintainers of track.yaml to the track row', () => {
    expect(trackRowData({ ...node, maintainers: ['mentor-a', 'mentor-b'] }).maintainers).toEqual([
      'mentor-a',
      'mentor-b',
    ]);
  });
});

describe('track downloads rows (learning-hub#170)', () => {
  const bytes = new Uint8Array([0xff, 0xfe, 0x41, 0x00]);
  const file = { path: 'setup/a.csv', size: 4, sha256: 'f'.repeat(64), text: false, bytes };
  const bundles = [
    { slug: 'setup', title: 'Bộ file', files: [file] },
    { slug: 'again', title: 'Lần nữa', files: [{ ...file, path: 'b.csv' }] },
  ];

  it('stores the bundle list without the bytes, and SQL NULL when there is none', () => {
    expect(trackRowData({ ...node, downloads: bundles }).downloads).toEqual([
      {
        slug: 'setup',
        title: 'Bộ file',
        files: [{ path: 'setup/a.csv', size: 4, sha256: file.sha256, text: false }],
      },
      {
        slug: 'again',
        title: 'Lần nữa',
        files: [{ path: 'b.csv', size: 4, sha256: file.sha256, text: false }],
      },
    ]);
    expect(trackRowData(node).downloads).toBe(Prisma.DbNull);
  });

  it('stores the same bytes once, exactly as read', () => {
    const rows = downloadBlobRows('t1', bundles);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ trackId: 't1', sha256: file.sha256, sizeBytes: 4 });
    expect(new Uint8Array(rows[0].content)).toEqual(bytes);
    expect(downloadBlobRows('t1', [])).toEqual([]);
  });
});

describe('lessonRowData', () => {
  const lesson: LessonNode = {
    uid: '00000000-0000-4000-8000-000000000101',
    slug: 'select-basics',
    title: 'SELECT cơ bản',
    summary: 'Lấy cột bằng `SELECT`, xem [bảng mẫu](/tracks/sql-30-days).',
    bodyMd: '# SELECT',
    estMinutes: 15,
    objectives: [],
    prerequisites: [],
    terms: ['select'],
    position: 2,
    sourcePath: 'tracks/sql-30-days/modules/01/lessons/select-basics.md',
    hash: 'b'.repeat(64),
  };

  // learning-hub#171: the outline and the lesson page read it from the row.
  it('writes the summary of the front matter', () => {
    expect(lessonRowData(lesson).summary).toBe(
      'Lấy cột bằng `SELECT`, xem [bảng mẫu](/tracks/sql-30-days).',
    );
  });

  it('writes null for a lesson without summary', () => {
    expect(lessonRowData({ ...lesson, summary: null }).summary).toBeNull();
  });

  it('keeps the other columns as before', () => {
    expect(lessonRowData(lesson)).toEqual({
      slug: 'select-basics',
      title: 'SELECT cơ bản',
      summary: lesson.summary,
      bodyMd: '# SELECT',
      estMinutes: 15,
      terms: ['select'],
      position: 2,
      status: 'active',
      sourcePath: 'tracks/sql-30-days/modules/01/lessons/select-basics.md',
      contentHash: 'b'.repeat(64),
    });
  });
});
