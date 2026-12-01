import { createHash } from 'node:crypto';
import { strFromU8, unzipSync } from 'fflate';
import { REQUIRED_ROLES, IS_PUBLIC } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TrackDownloadsController } from './track-downloads.controller';
import { TrackDownloadsService } from './track-downloads.service';

const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const utf8 = (text: string) => new TextEncoder().encode(text);

const COMPOSE = utf8('services:\n  db:\n    image: postgres:16\n');
const SCHEMA = utf8('CREATE TABLE khách_hàng (id INT);\n');
/** "id\r\n" in UTF-16 LE with a BOM, like the DSC Shop CSVs */
const UTF16 = new Uint8Array([0xff, 0xfe, 0x69, 0x00, 0x64, 0x00, 0x0d, 0x00, 0x0a, 0x00]);
const BLOBS = [COMPOSE, SCHEMA, UTF16];

const downloads = [
  {
    slug: 'setup',
    title: 'Bộ file cài đặt',
    files: [
      { path: 'docker-compose.yml', size: COMPOSE.length, sha256: sha(COMPOSE), text: true },
      { path: 'setup/01-schema.sql', size: SCHEMA.length, sha256: sha(SCHEMA), text: true },
      { path: 'setup/data/orders.csv', size: UTF16.length, sha256: sha(UTF16), text: false },
    ],
  },
];

const trackRow = (over: Record<string, unknown> = {}) => ({
  id: 't1',
  slug: 'sql-30-days',
  title: 'SQL 30 ngày',
  status: 'active',
  downloads,
  ...over,
});

/** Prisma with one track and the blobs it stores (Prisma gives Bytes as a Buffer). */
function setup(track: unknown = trackRow(), blobs: Uint8Array[] = BLOBS) {
  const rows = blobs.map((b) => ({ sha256: sha(b), content: Buffer.from(b) }));
  const prisma = {
    track: { findUnique: jest.fn().mockResolvedValue(track) },
    trackDownloadBlob: {
      findMany: jest.fn(async ({ where }: { where: { sha256: { in: string[] } } }) =>
        rows.filter((r) => where.sha256.in.includes(r.sha256)),
      ),
      findUnique: jest.fn(
        async ({ where }: { where: { trackId_sha256: { sha256: string } } }) =>
          rows.find((r) => r.sha256 === where.trackId_sha256.sha256) ?? null,
      ),
    },
  };
  return { prisma, service: new TrackDownloadsService(prisma as unknown as PrismaService) };
}

const notFound = { code: 'NOT_FOUND', status: 404 };

describe('TrackDownloadsService (learning-hub#170)', () => {
  it('lists the bundles with sizes, without hashes', async () => {
    const { service } = setup();
    const view = await service.list('sql-30-days');
    expect(view.track).toEqual({ slug: 'sql-30-days', title: 'SQL 30 ngày' });
    expect(view.bundles).toEqual([
      {
        slug: 'setup',
        title: 'Bộ file cài đặt',
        size: COMPOSE.length + SCHEMA.length + UTF16.length,
        files: [
          { path: 'docker-compose.yml', size: COMPOSE.length, text: true },
          { path: 'setup/01-schema.sql', size: SCHEMA.length, text: true },
          { path: 'setup/data/orders.csv', size: UTF16.length, text: false },
        ],
      },
    ]);
    expect(JSON.stringify(view)).not.toContain('sha256');
  });

  it('lists no bundles for a track without downloads', async () => {
    const { service } = setup(trackRow({ downloads: null }));
    await expect(service.list('sql-30-days')).resolves.toMatchObject({ bundles: [] });
  });

  it('zips the bundle under a <track> folder, byte for byte', async () => {
    const { service } = setup();
    const answer = await service.zip('sql-30-days', 'setup');
    expect(answer.fileName).toBe('sql-30-days-setup.zip');
    const files = unzipSync(answer.bytes);
    expect(Object.keys(files).sort()).toEqual([
      'sql-30-days/docker-compose.yml',
      'sql-30-days/setup/01-schema.sql',
      'sql-30-days/setup/data/orders.csv',
    ]);
    expect(strFromU8(files['sql-30-days/setup/01-schema.sql'])).toBe(
      'CREATE TABLE khách_hàng (id INT);\n',
    );
    expect(files['sql-30-days/setup/data/orders.csv']).toEqual(UTF16);
  });

  it('serves one file with its name and whether it is text', async () => {
    const { service } = setup();
    const text = await service.file('sql-30-days', 'setup', 'setup/01-schema.sql');
    expect(text).toEqual({ fileName: '01-schema.sql', text: true, bytes: SCHEMA });
    const csv = await service.file('sql-30-days', 'setup', 'setup/data/orders.csv');
    expect(csv).toMatchObject({ fileName: 'orders.csv', text: false, bytes: UTF16 });
  });

  it('answers 404 for an unknown or archived track', async () => {
    await expect(setup(null).service.list('nope')).rejects.toMatchObject(notFound);
    const archived = setup(trackRow({ status: 'archived' })).service;
    await expect(archived.zip('sql-30-days', 'setup')).rejects.toMatchObject(notFound);
  });

  it('answers 404 for an unknown bundle or path, traversal included', async () => {
    const { service } = setup();
    await expect(service.zip('sql-30-days', 'other')).rejects.toMatchObject(notFound);
    for (const path of [
      'nope.sql',
      '../track.yaml',
      'setup/../docker-compose.yml',
      '/etc/passwd',
    ]) {
      await expect(service.file('sql-30-days', 'setup', path)).rejects.toBeInstanceOf(DomainError);
    }
    await expect(service.file('sql-30-days', 'other', 'docker-compose.yml')).rejects.toMatchObject(
      notFound,
    );
  });

  it('answers 404 instead of a broken zip when stored bytes are missing', async () => {
    const { service } = setup(trackRow(), [COMPOSE]);
    await expect(service.zip('sql-30-days', 'setup')).rejects.toMatchObject(notFound);
    await expect(service.file('sql-30-days', 'setup', 'setup/01-schema.sql')).rejects.toMatchObject(
      notFound,
    );
  });
});

describe('TrackDownloadsController access', () => {
  it('is for signed-in members only, never public', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, TrackDownloadsController)).toEqual(['member']);
    expect(Reflect.getMetadata(IS_PUBLIC, TrackDownloadsController)).toBeUndefined();
  });
});
