import type { TrackNode } from '@hub/content';
import { Prisma } from '@prisma/client';
import { STALE_HASH, trackRowData, trackSnapshotHash } from './catalog-rows';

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
  setupMd: null,
  resourcesMd: null,
  glossary: null,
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
    expect(trackSnapshotHash({ contentHash: 'abc', outcomes: ['x'] })).toBe('abc');
  });

  it('reports a track stored before outcomes were kept as changed', () => {
    expect(trackSnapshotHash({ contentHash: 'a'.repeat(64), outcomes: [] })).toBe(STALE_HASH);
    expect(STALE_HASH).not.toMatch(/^[0-9a-f]{64}$/);
  });
});
