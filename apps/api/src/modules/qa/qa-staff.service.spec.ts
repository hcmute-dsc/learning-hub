import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { UsersService } from '../users/users.service';
import type { MentorTracksReader } from '../mentorship/mentor-tracks.reader';
import { QaController, QaHelperController } from './qa.controller';
import { QaHelperReader } from './qa-helper.reader';
import { QaStaffService } from './qa-staff.service';

const NOW = new Date('2026-12-01T05:00:00Z');
const author = { githubLogin: 'an', displayName: 'An', avatarUrl: null, roles: [] };

const user = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

const question = (id: string, targetId: string) => ({
  id,
  title: null,
  body: `Câu hỏi ${id}\n\ncó  nhiều   dòng`,
  status: 'open',
  targetKind: 'lesson',
  targetId,
  createdAt: NOW,
  author,
  track: { slug: 'git', title: 'Git' },
});

function setup(mentorTracks: { id: string; slug: string; title: string }[] = []) {
  const questionFindMany = jest.fn(async (args: { where: { id?: unknown } }) =>
    // the unanswered query has no id filter; the reported lookup asks by id
    args.where.id ? [question('q2', 'l1')] : [question('q1', 'l1'), question('q3', 'gone')],
  );
  const prisma = {
    question: { findMany: questionFindMany },
    answer: { findMany: jest.fn(async () => []) },
    lesson: { findMany: jest.fn(async () => [{ id: 'l1', title: 'Bài 1' }]) },
    exercise: { findMany: jest.fn(async () => []) },
    qaReport: {
      findMany: jest.fn(async () => [
        {
          reason: 'spam',
          createdAt: NOW,
          questionId: 'q2',
          answerId: null,
          reporter: { githubLogin: 'chau' },
        },
        {
          reason: null,
          createdAt: NOW,
          questionId: 'q2',
          answerId: null,
          reporter: { githubLogin: 'dung' },
        },
      ]),
    },
  } as unknown as PrismaService;
  const reader = { activeFor: jest.fn(async () => mentorTracks) } as unknown as MentorTracksReader;
  return { service: new QaStaffService(prisma, reader), questionFindMany };
}

describe('QaStaffService (learning-hub#139 part 2)', () => {
  it('needs the mentor role for the staff list and dismiss; reports and helpers are for members', () => {
    const roles = (method: keyof QaController) =>
      Reflect.getMetadata(REQUIRED_ROLES, QaController.prototype[method]);
    expect(roles('staff')).toEqual(['mentor']);
    expect(roles('dismissReports')).toEqual(['mentor']);
    expect(roles('reportQuestion')).toBeUndefined();
    expect(roles('reportAnswer')).toBeUndefined();
    expect(Reflect.getMetadata(REQUIRED_ROLES, QaHelperController.prototype.stats)).toBeUndefined();
  });

  it('shows admins every track, oldest first, without unpublished lessons', async () => {
    const { service, questionFindMany } = setup();
    const inbox = await service.inbox(user('admin', 'admin'));
    expect(inbox.scope).toBe('all');
    expect(inbox.unanswered.map((q) => q.id)).toEqual(['q1']);
    expect(inbox.unanswered[0]).toMatchObject({
      excerpt: 'Câu hỏi q1 có nhiều dòng',
      place: { title: 'Bài 1', link: '/lessons/l1#q-q1', track: { slug: 'git' } },
    });
    expect(questionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ trackId: expect.anything() }),
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('limits a mentor to their tracks, and lists nothing when they have none', async () => {
    const mine = setup([{ id: 't-git', slug: 'git', title: 'Git' }]);
    const inbox = await mine.service.inbox(user('m', 'mentor'));
    expect(inbox.scope).toEqual(['Git']);
    expect(mine.questionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ trackId: { in: ['t-git'] }, status: 'open' }),
      }),
    );

    const none = setup([]);
    const empty = await none.service.inbox(user('m', 'mentor'));
    expect(empty).toMatchObject({ scope: [], unanswered: [] });
  });

  it('groups open reports by post, with every reporter and reason', async () => {
    const inbox = await setup().service.inbox(user('m', 'mentor'));
    expect(inbox.reported).toEqual([
      expect.objectContaining({
        post: 'question',
        id: 'q2',
        hidden: false,
        reports: [
          { reporter: 'chau', reason: 'spam', createdAt: NOW.toISOString() },
          { reporter: 'dung', reason: null, createdAt: NOW.toISOString() },
        ],
      }),
    ]);
  });

  it('refuses members', async () => {
    await expect(setup().service.inbox(user('chau'))).rejects.toMatchObject({ status: 403 });
  });
});

describe('QaHelperReader (learning-hub#139 part 2)', () => {
  function reader(found: boolean, count: number) {
    const prisma = { answer: { count: jest.fn(async () => count) } } as unknown as PrismaService;
    const users = {
      findActiveByLogin: jest.fn(async () => (found ? { id: 'u1' } : null)),
    } as unknown as UsersService;
    return { reader: new QaHelperReader(prisma, users), prisma };
  }

  it('counts helpful answers members still see', async () => {
    const { reader: r, prisma } = reader(true, 3);
    await expect(r.statsFor('an')).resolves.toEqual({ helpfulAnswers: 3, helper: true });
    expect(prisma.answer.count).toHaveBeenCalledWith({
      where: {
        authorId: 'u1',
        helpful: true,
        hidden: false,
        question: { status: { not: 'hidden' } },
      },
    });
    await expect(reader(true, 0).reader.statsFor('an')).resolves.toEqual({
      helpfulAnswers: 0,
      helper: false,
    });
  });

  it('404s like the profile for an unknown or inactive member', async () => {
    await expect(reader(false, 0).reader.statsFor('ghost')).rejects.toMatchObject({
      status: 404,
    });
  });
});
