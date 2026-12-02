import type { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainError } from '../../common/errors';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { CompletedTracksReader } from '../learning/completed-tracks.reader';
import type { MentorTracksReader } from '../mentorship/mentor-tracks.reader';
import type { TrackMentorsService } from '../mentorship/track-mentors.service';
import type { PeerReviewStatsReader } from '../peer-reviews/peer-review-stats.reader';
import type { QaHelperReader } from '../qa/qa-helper.reader';
import type { UsersService } from '../users/users.service';
import { MentorPathEvents } from './mentor-path.events';
import { MentorPathService } from './mentor-path.service';

const NOW = new Date('2026-12-01T03:00:00Z');
const ADMIN = '00000000-0000-4000-8000-000000000001';
const MEMBER = '00000000-0000-4000-8000-000000000002';
const GUIDE = '00000000-0000-4000-8000-000000000003';
const APP = '00000000-0000-4000-8000-0000000000aa';

const guide = { id: GUIDE, githubLogin: 'binh', displayName: 'Bình', avatarUrl: null };

function setup() {
  const prisma = {
    track: {
      findFirst: jest.fn().mockResolvedValue({ id: 'track-1' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    trackMentor: { count: jest.fn().mockResolvedValue(0) },
    mentorApplication: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue({
        id: APP,
        status: 'pending',
        userId: MEMBER,
        trackId: 'track-1',
        user: { githubLogin: 'an', status: 'active', deletedAt: null },
        track: { slug: 'git', title: 'Git', status: 'active' },
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const completed = {
    forUser: jest.fn().mockResolvedValue([{ trackId: 'track-1', completedAt: NOW }]),
  };
  const qa = { helpfulAnswers: jest.fn().mockResolvedValue(3) };
  const peer = { helpfulGiven: jest.fn().mockResolvedValue(2) };
  const mentorTracks = { activeFor: jest.fn().mockResolvedValue([]) };
  const trackMentors = {
    assign: jest.fn().mockResolvedValue(undefined),
    forTrack: jest.fn().mockResolvedValue([guide]),
  };
  const users = { addRole: jest.fn().mockResolvedValue(true) };
  const events = { emit: jest.fn() };
  const clock: Clock = { now: () => NOW };
  const service = new MentorPathService(
    prisma as unknown as PrismaService,
    clock,
    events as unknown as EventEmitter2,
    completed as unknown as CompletedTracksReader,
    qa as unknown as QaHelperReader,
    peer as unknown as PeerReviewStatsReader,
    mentorTracks as unknown as MentorTracksReader,
    trackMentors as unknown as TrackMentorsService,
    users as unknown as UsersService,
  );
  return { service, prisma, completed, qa, mentorTracks, trackMentors, users, events };
}

describe('MentorPathService.view', () => {
  it('loads mentored tracks alongside completed ones so existing mentors see their tracks (#195)', async () => {
    const { service, prisma, completed, mentorTracks } = setup();
    completed.forUser.mockResolvedValue([]);
    mentorTracks.activeFor.mockResolvedValue([{ id: 'track-2', slug: 'sql', title: 'SQL' }]);
    prisma.track.findMany.mockResolvedValue([{ id: 'track-2', slug: 'sql', title: 'SQL' }]);

    const view = await service.view(MEMBER);

    expect(prisma.track.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['track-2'] }, status: 'active' } }),
    );
    expect(view.tracks).toEqual([
      { slug: 'sql', title: 'SQL', completedAt: null, state: 'mentor', lastApplication: null },
    ]);
  });
});

describe('MentorPathService.apply', () => {
  it('saves the application of an eligible member', async () => {
    const { service, prisma } = setup();
    await service.apply(MEMBER, 'git', 'Mình muốn giúp các bạn khóa sau');
    expect(prisma.mentorApplication.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: MEMBER,
        trackId: 'track-1',
        motivation: 'Mình muốn giúp các bạn khóa sau',
      }),
    });
  });

  it('refuses a member below a minimum, without writing', async () => {
    const { service, prisma, qa } = setup();
    qa.helpfulAnswers.mockResolvedValue(2);
    await expect(service.apply(MEMBER, 'git', null)).rejects.toMatchObject({ status: 409 });
    expect(prisma.mentorApplication.create).not.toHaveBeenCalled();
  });

  it('refuses a track the member has not completed', async () => {
    const { service, completed } = setup();
    completed.forUser.mockResolvedValue([]);
    await expect(service.apply(MEMBER, 'git', null)).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a mentor of the track', async () => {
    const { service, prisma } = setup();
    prisma.trackMentor.count.mockResolvedValue(1);
    await expect(service.apply(MEMBER, 'git', null)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('mentor'),
    });
  });

  it('turns the one-pending unique index into a 409 (double click)', async () => {
    const { service, prisma } = setup();
    prisma.mentorApplication.create.mockRejectedValue({ code: 'P2002', meta: {} });
    await expect(service.apply(MEMBER, 'git', null)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('chờ duyệt'),
    });
  });

  it('is 404 for an unknown or archived track', async () => {
    const { service, prisma } = setup();
    prisma.track.findFirst.mockResolvedValue(null);
    await expect(service.apply(MEMBER, 'old', null)).rejects.toMatchObject({ status: 404 });
  });
});

describe('MentorPathService.approve', () => {
  it('claims the application, adds the role, assigns the track as trainee, then emits', async () => {
    const { service, prisma, users, trackMentors, events } = setup();
    await service.approve(ADMIN, APP, { trainee: true, guideMentorId: GUIDE });

    expect(prisma.mentorApplication.updateMany).toHaveBeenCalledWith({
      where: { id: APP, status: 'pending' },
      data: { status: 'approved', decidedBy: ADMIN, decidedAt: NOW },
    });
    expect(users.addRole).toHaveBeenCalledWith(ADMIN, MEMBER, 'mentor');
    expect(trackMentors.assign).toHaveBeenCalledWith(ADMIN, MEMBER, 'git', {
      trainee: true,
      guideMentorId: GUIDE,
    });
    expect(events.emit).toHaveBeenCalledWith(
      MentorPathEvents.ApplicationDecided,
      expect.objectContaining({
        outcome: 'approved',
        applicantLogin: 'an',
        trainee: true,
        guide: { login: 'binh', name: 'Bình' },
      }),
    );
  });

  it('drops the guide of a full mentor', async () => {
    const { service, trackMentors, events } = setup();
    await service.approve(ADMIN, APP, { trainee: false, guideMentorId: GUIDE });
    expect(trackMentors.assign).toHaveBeenCalledWith(ADMIN, MEMBER, 'git', {
      trainee: false,
      guideMentorId: null,
    });
    expect(events.emit).toHaveBeenCalledWith(
      MentorPathEvents.ApplicationDecided,
      expect.objectContaining({ guide: null }),
    );
  });

  it('lets only one of two admins go on: the second gets 409 and changes nothing', async () => {
    const { service, prisma, users, trackMentors, events } = setup();
    prisma.mentorApplication.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.approve(ADMIN, APP, { trainee: true, guideMentorId: null }),
    ).rejects.toMatchObject({ status: 409 });
    expect(users.addRole).not.toHaveBeenCalled();
    expect(trackMentors.assign).not.toHaveBeenCalled();
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('refuses a guide who is not a mentor of the track, before claiming', async () => {
    const { service, prisma, trackMentors } = setup();
    trackMentors.forTrack.mockResolvedValue([]);
    await expect(
      service.approve(ADMIN, APP, { trainee: true, guideMentorId: GUIDE }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.mentorApplication.updateMany).not.toHaveBeenCalled();
  });

  it('puts the application back to pending when the assignment fails', async () => {
    const { service, prisma, trackMentors, events } = setup();
    trackMentors.assign.mockRejectedValue(DomainError.conflict('Mentor này đã phụ trách'));
    await expect(
      service.approve(ADMIN, APP, { trainee: true, guideMentorId: null }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.mentorApplication.updateMany).toHaveBeenLastCalledWith({
      where: { id: APP, status: 'approved' },
      data: { status: 'pending', decidedBy: null, decidedAt: null },
    });
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('refuses an application that is already decided', async () => {
    const { service, prisma } = setup();
    prisma.mentorApplication.findUnique.mockResolvedValue({
      ...(await prisma.mentorApplication.findUnique()),
      status: 'rejected',
    });
    await expect(
      service.approve(ADMIN, APP, { trainee: true, guideMentorId: null }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.mentorApplication.updateMany).not.toHaveBeenCalled();
  });

  it('is 404 for an unknown application', async () => {
    const { service, prisma } = setup();
    prisma.mentorApplication.findUnique.mockResolvedValue(null);
    await expect(
      service.approve(ADMIN, APP, { trainee: true, guideMentorId: null }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('MentorPathService.reject', () => {
  it('stores the note and emits the decision', async () => {
    const { service, prisma, events } = setup();
    await service.reject(ADMIN, APP, 'Thêm vài câu trả lời nữa nhé');
    expect(prisma.mentorApplication.updateMany).toHaveBeenCalledWith({
      where: { id: APP, status: 'pending' },
      data: {
        status: 'rejected',
        decidedBy: ADMIN,
        decidedAt: NOW,
        decisionNote: 'Thêm vài câu trả lời nữa nhé',
      },
    });
    expect(events.emit).toHaveBeenCalledWith(
      MentorPathEvents.ApplicationDecided,
      expect.objectContaining({ outcome: 'rejected', note: 'Thêm vài câu trả lời nữa nhé' }),
    );
  });

  it('emits nothing when another admin decided first', async () => {
    const { service, prisma, events } = setup();
    prisma.mentorApplication.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.reject(ADMIN, APP, null)).rejects.toMatchObject({ status: 409 });
    expect(events.emit).not.toHaveBeenCalled();
  });
});

describe('MentorPathService.pendingForAdmin', () => {
  it('adds the applicant numbers and the track mentors, without the applicant', async () => {
    const { service, prisma, trackMentors } = setup();
    const applicant = { id: MEMBER, githubLogin: 'an', displayName: 'An', avatarUrl: null };
    prisma.mentorApplication.findMany.mockResolvedValue([
      {
        id: APP,
        motivation: null,
        createdAt: NOW,
        user: applicant,
        track: { slug: 'git', title: 'Git' },
      },
    ]);
    trackMentors.forTrack.mockResolvedValue([guide, applicant]);
    const [row] = await service.pendingForAdmin();
    expect(row).toEqual({
      id: APP,
      applicant,
      track: { slug: 'git', title: 'Git' },
      motivation: null,
      createdAt: NOW.toISOString(),
      helpfulAnswers: 3,
      helpfulPeerReviews: 2,
      guides: [guide],
    });
  });
});
