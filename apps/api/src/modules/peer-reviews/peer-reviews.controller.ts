import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { peerReviewSchema, type PeerReviewInput } from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { PeerReviewsService } from './peer-reviews.service';

const idPipe = new ZodPipe(z.string().uuid());

/**
 * Peer review of project submissions (learning-hub#142). Deliberately open to any
 * signed-in member (global guard): who may give or read on a given submission is decided
 * in peer-review-rules.ts (completed the project / the author / mentor or admin).
 */
@ApiTags('peer-reviews')
@Controller()
export class PeerReviewsController {
  constructor(private readonly peerReviews: PeerReviewsService) {}

  /** The "Góp ý cho bạn khác" panel: may I give advice here, and on which submission. */
  @Get('exercises/:id/peer-review')
  invite(@CurrentUser() user: AuthUser, @Param('id', idPipe) id: string) {
    return this.peerReviews.invite(user, id).then((data) => ({ data }));
  }

  /** 201; 403 own work or exercise not completed, 409 not waiting / already given / daily limit. */
  @Post('submissions/:id/peer-reviews')
  give(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(peerReviewSchema)) body: PeerReviewInput,
  ) {
    return this.peerReviews.give(user, id, body).then((data) => ({ data }));
  }

  /** The submission's author and staff; 403 for anyone else. */
  @Get('submissions/:id/peer-reviews')
  list(@CurrentUser() user: AuthUser, @Param('id', idPipe) id: string) {
    return this.peerReviews.list(user, id).then((data) => ({ data }));
  }
}
