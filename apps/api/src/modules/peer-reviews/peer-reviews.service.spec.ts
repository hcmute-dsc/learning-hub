import type { EventEmitter2 } from '@nestjs/event-emitter';
import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { SubmissionReviewService } from '../submissions/submission-review.service';
import type { PeopleReader } from '../users/people.reader';
import { PeerReviewsController } from './peer-reviews.controller';
import { PeerReviewEvents } from './peer-reviews.events';
import { PeerReviewsService } from './peer-reviews.service';

const NOW = new Date('2026-12-01T03:00:00Z');
const member = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

const stored = {
  id: 'p1',
  submissionId: 's1',
  reviewerId: 'an',
  notes: [{ criterion: 'Đúng yêu cầu', note: 'Tốt' }],
  summary: 'Ổn',
  createdAt: NOW,
};

function setup() {
  const prisma = {
    peerReview: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue(stored),
      findMany: jest.fn().mockResolvedValue([stored]),
    },
  };
  const submissions = {
    forReview: jest.fn().mockResolvedValue({
      submission: { id: 's1', userId: 'binh', status: 'awaiting_review' },
      exercise: { id: 'e1', type: 'project' },
      rubric: [{ criterion: 'Đúng yêu cầu', weight: 1 }],
    }),
    hasApproved: jest.fn().mockResolvedValue(true),
    owner: jest.fn().mockResolvedValue({ userId: 'binh', exerciseId: 'e1' }),
  };
  const people = {
    byIds: jest
      .fn()
      .mockResolvedValue(
        new Map([['an', { id: 'an', githubLogin: 'an', displayName: 'An', avatarUrl: null }]]),
      ),
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const service = new PeerReviewsService(
    prisma as unknown as PrismaService,
    submissions as unknown as SubmissionReviewService,
    people as unknown as PeopleReader,
    events as unknown as EventEmitter2,
    { now: () => NOW } as Clock,
  );
  return { service, prisma, submissions, people, events };
}

describe('PeerReviewsService', () => {
  it('saves advice without touching the submission and rings the author’s bell', async () => {
    const { service, prisma, events } = setup();
    const view = await service.give(member('an'), 's1', {
      notes: [{ criterion: 'Đúng yêu cầu', note: 'Tốt' }],
      summary: 'Ổn',
    });
    expect(prisma.peerReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ submissionId: 's1', reviewerId: 'an' }),
      }),
    );
    expect(events.emitAsync).toHaveBeenCalledWith(
      PeerReviewEvents.Given,
      expect.objectContaining({ memberId: 'binh', reviewerId: 'an', exerciseId: 'e1' }),
    );
    expect(view.isMine).toBe(true);
  });

  it('never looks up reviewer names for the author', async () => {
    const { service, people } = setup();
    const [view] = await service.list(member('binh'), 's1');
    expect(view?.reviewer).toBeNull();
    expect(people.byIds).not.toHaveBeenCalled();
  });

  it('names the reviewer for a mentor', async () => {
    const { service } = setup();
    const [view] = await service.list(member('chau', 'mentor'), 's1');
    expect(view?.reviewer?.displayName).toBe('An');
  });

  it('turns a double click into one row and a 409', async () => {
    const { service, prisma, events } = setup();
    prisma.peerReview.create.mockRejectedValueOnce({ code: 'P2002' });
    const sent = service.give(member('an'), 's1', {
      notes: [{ criterion: 'Đúng yêu cầu', note: '' }],
      summary: 'Ổn',
    });
    await expect(sent).rejects.toMatchObject({ status: 409 });
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('is open to any signed-in member: the rules decide per submission', () => {
    for (const handler of ['invite', 'give', 'list'] as const) {
      const roles = Reflect.getMetadata(REQUIRED_ROLES, PeerReviewsController.prototype[handler]);
      expect(roles).toBeUndefined();
    }
  });
});
