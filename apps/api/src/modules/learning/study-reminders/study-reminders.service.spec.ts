import type { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainError } from '../../../common/errors';
import type { Clock } from '../../../infrastructure/clock';
import type { CatalogReader, TrackOutline } from '../../catalog/catalog.reader';
import { LearningEvents } from '../learning.events';
import type { ItemStatuses } from '../progress';
import type { ProgressService } from '../progress.service';
import type { MemberFacts, StudyReminderRepository } from './study-reminder.repository';
import { StudyRemindersService } from './study-reminders.service';

const now = new Date('2026-12-10T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

const outline: TrackOutline = {
  id: 't-git',
  slug: 'git',
  title: 'Git',
  level: 'beginner',
  tags: ['git'],
  hasSetup: false,
  items: [
    { kind: 'lesson', id: 'l-1', title: 'Init', moduleSlug: 'm1' },
    { kind: 'lesson', id: 'l-2', title: 'Commit', moduleSlug: 'm1' },
    { kind: 'exercise', id: 'e-1', title: 'Repo đầu tiên', moduleSlug: 'm1' },
  ],
};

const idle: MemberFacts = {
  userId: 'an',
  lastLearnedAt: daysAgo(6),
  enrollments: [
    { trackId: 't-git', enrolledAt: daysAgo(20), lastActivityAt: daysAgo(6), remindersSentAt: [] },
  ],
};

function setup(opts: {
  members: MemberFacts[];
  statuses?: ItemStatuses;
  /** statuses per track id, for members with several tracks */
  statusesByTrack?: Record<string, ItemStatuses>;
  claim?: boolean;
  outlineFails?: boolean;
}) {
  const repo = {
    candidates: jest.fn(async () => opts.members),
    claim: jest.fn(async () => opts.claim ?? true),
    activeMentor: jest.fn(async () => ({ login: 'chau', name: 'Châu' })),
  };
  const emit = jest.fn(async (_name: string, _event: unknown) => []);
  const service = new StudyRemindersService(
    repo as unknown as StudyReminderRepository,
    {
      trackOutline: async ({ id }: { id: string }) => {
        if (opts.outlineFails) throw DomainError.notFound('Track');
        return { ...outline, id };
      },
    } as unknown as CatalogReader,
    {
      statusesFor: async (_userId: string, o: TrackOutline) =>
        opts.statusesByTrack?.[o.id] ??
        opts.statuses ?? {
          lessons: new Map([['l-1', 'completed' as const]]),
          exercises: new Map(),
        },
    } as unknown as ProgressService,
    { now: () => now } as Clock,
    { emitAsync: emit } as unknown as EventEmitter2,
  );
  return { service, repo, emit };
}

describe('StudyRemindersService.run', () => {
  it('claims the day and announces the next item, the chapter count and the mentor', async () => {
    const { service, repo, emit } = setup({ members: [idle] });
    expect(await service.run('2026-12-10')).toBe(1);
    expect(repo.claim).toHaveBeenCalledWith('an', 't-git', '2026-12-10', now);
    expect(emit).toHaveBeenCalledWith(LearningEvents.StudyReminderDue, {
      userId: 'an',
      trackSlug: 'git',
      trackTitle: 'Git',
      next: { kind: 'lesson', id: 'l-2', title: 'Commit' },
      leftInChapter: 2,
      mentor: { login: 'chau', name: 'Châu' },
    });
  });

  it('sends nothing when another process already claimed the member today', async () => {
    const { service, emit } = setup({ members: [idle], claim: false });
    expect(await service.run('2026-12-10')).toBe(0);
    expect(emit).not.toHaveBeenCalled();
  });

  it('skips a member who learned recently', async () => {
    const { service, repo } = setup({ members: [{ ...idle, lastLearnedAt: daysAgo(1) }] });
    expect(await service.run('2026-12-10')).toBe(0);
    expect(repo.claim).not.toHaveBeenCalled();
  });

  it('skips a track where everything is done', async () => {
    const done: ItemStatuses = {
      lessons: new Map([
        ['l-1', 'completed' as const],
        ['l-2', 'completed' as const],
      ]),
      exercises: new Map([['e-1', 'completed' as const]]),
    };
    const { service, repo } = setup({ members: [idle], statuses: done });
    expect(await service.run('2026-12-10')).toBe(0);
    expect(repo.claim).not.toHaveBeenCalled();
  });

  it('does not nag about work waiting for review, and tries the next track', async () => {
    const waiting: ItemStatuses = {
      lessons: new Map([
        ['l-1', 'completed' as const],
        ['l-2', 'completed' as const],
      ]),
      exercises: new Map([['e-1', 'in_review' as const]]),
    };
    const twoTracks: MemberFacts = {
      ...idle,
      enrollments: [
        idle.enrollments[0]!,
        {
          trackId: 't-sql',
          enrolledAt: daysAgo(20),
          lastActivityAt: daysAgo(9),
          remindersSentAt: [],
        },
      ],
    };
    const { service, repo, emit } = setup({
      members: [twoTracks],
      statusesByTrack: { 't-git': waiting },
    });
    expect(await service.run('2026-12-10')).toBe(1);
    expect(repo.claim).toHaveBeenCalledTimes(1);
    expect(repo.claim).toHaveBeenCalledWith('an', 't-sql', '2026-12-10', now);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('keeps going for other members when one track is gone', async () => {
    const { service, repo } = setup({
      members: [idle, { ...idle, userId: 'binh' }],
      outlineFails: true,
    });
    expect(await service.run('2026-12-10')).toBe(0);
    expect(repo.claim).not.toHaveBeenCalled();
  });
});
