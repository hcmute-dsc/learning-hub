import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { LessonProgressRepository } from './lesson-progress.repository';

/** Query-level checks with a fake Prisma: which writes `save` sends. */
function setup(existing: { status: string } | null) {
  const prisma = {
    lessonProgress: {
      findUnique: jest.fn().mockResolvedValue(existing),
      upsert: jest.fn().mockResolvedValue({}),
    },
  };
  const repo = new LessonProgressRepository(prisma as unknown as PrismaService);
  return { prisma, repo };
}

const NOW = new Date('2026-12-01T03:00:00Z');

describe('LessonProgressRepository.save', () => {
  it('stores the completion time the first time a lesson is completed', async () => {
    const { prisma, repo } = setup({ status: 'in_progress' });
    await repo.save('u-1', 'l-1', 'completed', NOW);
    expect(prisma.lessonProgress.upsert.mock.calls[0][0].update).toEqual({
      status: 'completed',
      completedAt: NOW,
    });
  });

  it('keeps the first completion time when "completed" is saved again', async () => {
    // otherwise a stale tab moves an old lesson into this week's goal and out of its own week
    const { prisma, repo } = setup({ status: 'completed' });
    await repo.save('u-1', 'l-1', 'completed', NOW);
    expect(prisma.lessonProgress.upsert).not.toHaveBeenCalled();
  });

  it('clears the completion time when the member reopens the lesson', async () => {
    const { prisma, repo } = setup({ status: 'completed' });
    await repo.save('u-1', 'l-1', 'in_progress', NOW);
    expect(prisma.lessonProgress.upsert.mock.calls[0][0].update).toEqual({
      status: 'in_progress',
      completedAt: null,
    });
  });
});
