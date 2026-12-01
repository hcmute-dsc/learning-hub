import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  GITHUB_LOGIN_PATTERN,
  approveMentorApplicationSchema,
  mentorApplicationSchema,
  rejectMentorApplicationSchema,
  type MentorTraineeStatus,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser, Roles } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { ZodPipe } from '../../common/zod';
import { MentorTracksReader } from '../mentorship/mentor-tracks.reader';
import { UsersService } from '../users/users.service';
import { MentorPathService } from './mentor-path.service';

const idPipe = new ZodPipe(z.string().uuid());
const loginPipe = new ZodPipe(z.string().regex(GITHUB_LOGIN_PATTERN));

/**
 * The member's own side of the mentor path (learning-hub#143). No @Roles: any signed-in
 * approved member (global guard), and only ever their own data.
 */
@ApiTags('mentor-path')
@Controller('me')
export class MyMentorPathController {
  constructor(private readonly mentorPath: MentorPathService) {}

  @Get('mentor-path')
  view(@CurrentUser() user: AuthUser) {
    return this.mentorPath.view(user.id).then((data) => ({ data }));
  }

  @Post('mentor-applications')
  @HttpCode(204)
  apply(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(mentorApplicationSchema)) body: z.output<typeof mentorApplicationSchema>,
  ) {
    return this.mentorPath.apply(user.id, body.trackSlug, body.motivation);
  }
}

/** Applications on /admin/mentors: admin only, like the rest of that page. */
@ApiTags('admin')
@Roles('admin')
@Controller('admin/mentors/applications')
export class AdminMentorApplicationsController {
  constructor(private readonly mentorPath: MentorPathService) {}

  @Get()
  list() {
    return this.mentorPath.pendingForAdmin().then((data) => ({ data }));
  }

  @Post(':id/approve')
  @HttpCode(204)
  approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(approveMentorApplicationSchema))
    body: z.output<typeof approveMentorApplicationSchema>,
  ) {
    return this.mentorPath.approve(actor.id, id, body);
  }

  @Post(':id/reject')
  @HttpCode(204)
  reject(
    @CurrentUser() actor: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(rejectMentorApplicationSchema))
    body: z.output<typeof rejectMentorApplicationSchema>,
  ) {
    return this.mentorPath.reject(actor.id, id, body.note);
  }
}

/** "Mentor tập sự" label on a profile; any signed-in member (global guard), 404 like it. */
@ApiTags('mentor-path')
@Controller('members')
export class MentorTraineeController {
  constructor(
    private readonly users: UsersService,
    private readonly mentorTracks: MentorTracksReader,
  ) {}

  @Get(':login/mentor-trainee')
  async status(@Param('login', loginPipe) login: string) {
    const member = await this.users.findActiveByLogin(login);
    if (!member) throw DomainError.notFound('Member');
    const data: MentorTraineeStatus = { tracks: await this.mentorTracks.traineeTracks(member.id) };
    return { data };
  }
}
