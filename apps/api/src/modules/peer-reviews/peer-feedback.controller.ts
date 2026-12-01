import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  GITHUB_LOGIN_PATTERN,
  peerHelpfulSchema,
  peerModerationSchema,
  peerReportSchema,
  type PeerHelpfulInput,
  type PeerModerationInput,
  type PeerReportInput,
  type PeerReviewStats,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser, Roles } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { ZodPipe } from '../../common/zod';
import { UsersService } from '../users/users.service';
import { PeerFeedbackService } from './peer-feedback.service';
import { PeerReviewStatsReader } from './peer-review-stats.reader';

const idPipe = new ZodPipe(z.string().uuid());
const loginPipe = new ZodPipe(z.string().regex(GITHUB_LOGIN_PATTERN));

/**
 * After a peer review is given (learning-hub#142, part 2). "Hữu ích" and report are for
 * the submission's author, who is usually not a mentor, so they have no @Roles: the rules
 * check the author (peer-feedback-rules.ts). Moderation and the open reports need the
 * mentor role (admin always passes), and the rules check again.
 */
@ApiTags('peer-reviews')
@Controller()
export class PeerFeedbackController {
  constructor(
    private readonly feedback: PeerFeedbackService,
    private readonly stats: PeerReviewStatsReader,
    private readonly users: UsersService,
  ) {}

  /** The author's "Hữu ích"; sending the current value again is a no-op. */
  @Put('peer-reviews/:id/helpful')
  setHelpful(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(peerHelpfulSchema)) body: PeerHelpfulInput,
  ) {
    return this.feedback.setHelpful(user, id, body.helpful).then((data) => ({ data }));
  }

  /** 201; 403 not the author, 404 hidden, 409 already reported or marked helpful. */
  @Post('peer-reviews/:id/report')
  report(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(peerReportSchema)) body: PeerReportInput,
  ) {
    return this.feedback.report(user, id, body.reason).then((data) => ({ data }));
  }

  /** Hide, show again, or keep and close the report; 409 when someone else just did. */
  @Put('peer-reviews/:id/moderation')
  @Roles('mentor')
  moderate(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(peerModerationSchema)) body: PeerModerationInput,
  ) {
    return this.feedback.moderate(user, id, body.action).then((data) => ({ data }));
  }

  /** Open reports, oldest first, shown on the review queue. */
  @Get('peer-reviews/reports')
  @Roles('mentor')
  reports(@CurrentUser() user: AuthUser) {
    return this.feedback.openReports(user).then((data) => ({ data }));
  }

  /** The count on a member's profile; any signed-in member (global guard), 404 like it. */
  @Get('members/:login/peer-review-stats')
  async memberStats(@Param('login', loginPipe) login: string) {
    const member = await this.users.findActiveByLogin(login);
    if (!member) throw DomainError.notFound('Member');
    const data: PeerReviewStats = { helpfulGiven: await this.stats.helpfulGiven(member.id) };
    return { data };
  }
}
