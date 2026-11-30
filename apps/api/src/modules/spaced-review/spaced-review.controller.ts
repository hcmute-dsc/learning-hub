import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  spacedReviewAnswerSchema,
  spacedReviewSettingsSchema,
  type SpacedReviewAnswerInput,
  type SpacedReviewSettings,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { SpacedReviewService } from './spaced-review.service';

/**
 * "Ôn tập 5 phút" (learning-hub#141). Every signed-in active member, on their own cards only
 * (every query is scoped by the session's user id), so there is no @Roles.
 */
@ApiTags('spaced-review')
@Controller('me/spaced-review')
export class SpacedReviewController {
  constructor(private readonly review: SpacedReviewService) {}

  /** Today's session (creates the new cards it needs). */
  @Get()
  session(@CurrentUser() user: AuthUser) {
    return this.review.session(user.id).then((data) => ({ data }));
  }

  /** Dashboard widget: enabled and how many cards are due. */
  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.review.summary(user.id).then((data) => ({ data }));
  }

  @Post('cards/:id/answer')
  @HttpCode(200)
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(z.string().uuid())) id: string,
    @Body(new ZodPipe(spacedReviewAnswerSchema)) body: SpacedReviewAnswerInput,
  ) {
    return this.review.answer(user.id, id, body).then((data) => ({ data }));
  }

  @Get('settings')
  getSettings(@CurrentUser() user: AuthUser) {
    return this.review.settings(user.id).then((data) => ({ data }));
  }

  @Put('settings')
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(spacedReviewSettingsSchema)) body: SpacedReviewSettings,
  ) {
    return this.review.setEnabled(user.id, body.enabled).then((data) => ({ data }));
  }
}
