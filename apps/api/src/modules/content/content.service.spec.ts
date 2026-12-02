import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { CatalogWriter } from '../catalog/catalog.writer';
import type { UsersService } from '../users/users.service';
import { ContentEvents } from './content.events';
import { ContentService } from './content.service';
import type { ContentSource } from './ports/content-source';

const SHA = '446d33864773b2f7461a675045be76a95ec9d74a';
const REPO = 'hcmute-dsc/learning-hub-content';

const draft = {
  id: 'v-1',
  sourceRepo: REPO,
  commitSha: SHA,
  status: 'draft',
  summary: {},
  createdAt: new Date('2026-12-02T12:06:00Z'),
  publishedAt: null,
};

/** The error Prisma throws on a unique violation (only `code`/`meta` matter). */
const uniqueViolation = () =>
  Object.assign(new Error('Unique constraint failed on the fields: (`source_repo`,`commit_sha`)'), {
    code: 'P2002',
    meta: { target: ['source_repo', 'commit_sha'] },
  });

function setup() {
  const prisma = {
    contentVersion: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(draft),
    },
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const source = { sourceRepo: REPO, getHead: jest.fn().mockResolvedValue({ sha: SHA }) };
  const service = new ContentService(
    prisma as unknown as PrismaService,
    {} as CatalogWriter,
    { now: () => new Date() } as Clock,
    events as unknown as EventEmitter2,
    {} as UsersService,
    source as unknown as ContentSource,
    null,
  );
  // Reading the registry needs GitHub; these tests are about what happens around it.
  jest.spyOn(service as never, 'readAndPlan').mockResolvedValue({
    tree: { tracks: [], roadmap: null },
    issues: [],
    plan: null,
    solutionsFrom: null,
  } as never);
  return { service, prisma, events };
}

describe('ContentService.sync', () => {
  it('records a new draft for a commit synced for the first time', async () => {
    const { service, prisma, events } = setup();

    const result = await service.sync('admin-1');

    expect(result).toMatchObject({ created: true, version: { id: 'v-1', status: 'draft' } });
    expect(prisma.contentVersion.create).toHaveBeenCalledTimes(1);
    expect(events.emitAsync).toHaveBeenCalledWith(
      ContentEvents.Synced,
      expect.objectContaining({ versionId: 'v-1' }),
    );
  });

  it('returns the version a parallel sync just created instead of failing (#297)', async () => {
    // Two syncs of the same commit overlap: both find no version, both read GitHub for
    // ~30 s, the first one creates the draft, the second hits the unique key.
    const { service, prisma, events } = setup();
    prisma.contentVersion.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(draft);
    prisma.contentVersion.create.mockRejectedValueOnce(uniqueViolation());

    const result = await service.sync('admin-1');

    expect(result).toMatchObject({ created: false, version: { id: 'v-1', commitSha: SHA } });
    // the first sync already announced the draft; this one must not log it twice
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('still fails on other database errors', async () => {
    const { service, prisma } = setup();
    prisma.contentVersion.create.mockRejectedValueOnce(new Error('connection lost'));

    await expect(service.sync('admin-1')).rejects.toThrow('connection lost');
  });
});
