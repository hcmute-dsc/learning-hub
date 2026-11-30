import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createAnswerSchema,
  createQuestionSchema,
  qaListQuerySchema,
  updateAnswerSchema,
  updateQuestionSchema,
  type CreateAnswerInput,
  type CreateQuestionInput,
  type QaTargetInput,
  type UpdateAnswerInput,
  type UpdateQuestionInput,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { QaService } from './qa.service';

const idPipe = new ZodPipe(z.string().uuid());

/**
 * "Hỏi đáp" (learning-hub#139, BACKEND-DESIGN). Every endpoint is for any signed-in member
 * on purpose: Q&A is a community feature. Who may resolve (the asker or staff) and hide
 * (mentors, admins) is checked in QaService, because it depends on the post.
 */
@ApiTags('qa')
@Controller('qa')
export class QaController {
  constructor(private readonly qa: QaService) {}

  @Get('questions')
  list(@CurrentUser() user: AuthUser, @Query(new ZodPipe(qaListQuerySchema)) query: QaTargetInput) {
    return this.qa.list(user, query).then((data) => ({ data }));
  }

  @Post('questions')
  ask(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createQuestionSchema)) body: CreateQuestionInput,
  ) {
    return this.qa.ask(user, body).then((data) => ({ data }));
  }

  @Post('questions/:id/answers')
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(createAnswerSchema)) body: CreateAnswerInput,
  ) {
    return this.qa.answer(user, id, body).then((data) => ({ data }));
  }

  @Patch('questions/:id')
  @HttpCode(204)
  updateQuestion(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateQuestionSchema)) body: UpdateQuestionInput,
  ) {
    return this.qa.updateQuestion(user, id, body);
  }

  @Patch('answers/:id')
  @HttpCode(204)
  updateAnswer(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateAnswerSchema)) body: UpdateAnswerInput,
  ) {
    return this.qa.updateAnswer(user, id, body);
  }
}
