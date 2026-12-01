import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { IS_PUBLIC, REQUIRED_ROLES } from '../../common/auth.decorators';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ENV } from '../../infrastructure/config/env';
import { MentorshipModule } from './mentorship.module';
import { AdminMentorsController, TrackMentorsController } from './track-mentors.controller';
import { TrackMentorsService } from './track-mentors.service';

describe('MentorshipModule', () => {
  it('resolves without a database', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), InfrastructureModule, MentorshipModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ENV)
      .useValue({})
      .compile();

    expect(moduleRef.get(TrackMentorsService)).toBeInstanceOf(TrackMentorsService);
  });

  it('keeps assigning to admins, and lets anyone read a track’s mentors', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, AdminMentorsController)).toEqual(['admin']);
    expect(Reflect.getMetadata(IS_PUBLIC, AdminMentorsController)).toBeUndefined();
    expect(Reflect.getMetadata(REQUIRED_ROLES, TrackMentorsController)).toBeUndefined();
    expect(
      Reflect.getMetadata(REQUIRED_ROLES, TrackMentorsController.prototype.list),
    ).toBeUndefined();
    expect(Reflect.getMetadata(IS_PUBLIC, TrackMentorsController.prototype.list)).toBe(true);
  });

  // learning-hub#165: the public list shows what GitHub shows, not the internal user id.
  it('leaves the user id out of the public mentor list', () => {
    const service = { forTrack: jest.fn().mockResolvedValue([MENTOR]) };
    const controller = new TrackMentorsController(service as unknown as TrackMentorsService);
    return expect(controller.list('sql-30-days')).resolves.toEqual({
      data: [{ githubLogin: 'mentor-a', displayName: 'Mentor A', avatarUrl: null }],
    });
  });
});

const MENTOR = {
  id: '00000000-0000-4000-8000-000000000001',
  githubLogin: 'mentor-a',
  displayName: 'Mentor A',
  avatarUrl: null,
};
