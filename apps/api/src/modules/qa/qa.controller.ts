import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createAnswerSchema,
  createQaReportSchema,
  createQuestionSchema,
  dismissQaReportsSchema,
  GITHUB_LOGIN_PATTERN,
  qaListQuerySchema,
  updateAnswerSchema,
  updateQuestionSchema,
  type CreateAnswerInput,
  type CreateQaReportInput,
  type CreateQuestionInput,
  type DismissQaReportsInput,
  type QaTargetInput,
  type UpdateAnswerInput,
  type UpdateQuestionInput,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser, Roles } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { QaHelperReader } from './qa-helper.reader';
import { QaReportsService } from './qa-reports.service';
import { QaStaffService } from './qa-staff.service';
import { QaService } from './qa.service';

const idPipe = new ZodPipe(z.string().uuid());
const loginPipe = new ZodPipe(z.string().regex(GITHUB_LOGIN_PATTERN));

/**
 * "Hỏi đáp" (learning-hub#139, BACKEND-DESIGN). The member endpoints are for any signed-in
 * member on purpose: Q&A is a community feature. Who may resolve (the asker or staff) and
 * hide (mentors, admins) is checked in QaService, because it depends on the post. The staff
 * list and "dismiss reports" need the mentor role (admin always passes).
 */
@ApiTags('qa')
@Controller('qa')
export class QaController {
  constructor(
    private readonly qa: QaService,
    private readonly reports: QaReportsService,
    private readonly staffInbox: QaStaffService,
  ) {}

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

  /** Any member reports a post they can read, once, never their own (qa-rules). */
  @Post('questions/:id/report')
  reportQuestion(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(createQaReportSchema)) body: CreateQaReportInput,
  ) {
    return this.reports.report(user, 'question', id, body).then((data) => ({ data }));
  }

  @Post('answers/:id/report')
  reportAnswer(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(createQaReportSchema)) body: CreateQaReportInput,
  ) {
    return this.reports.report(user, 'answer', id, body).then((data) => ({ data }));
  }

  /** Staff page /admin/qa: reported posts and unanswered questions in the viewer's tracks. */
  @Get('staff')
  @Roles('mentor')
  staff(@CurrentUser() user: AuthUser) {
    return this.staffInbox.inbox(user).then((data) => ({ data }));
  }

  /** Staff keep a reported post: its open reports become "dismissed". */
  @Post('reports/dismiss')
  @Roles('mentor')
  @HttpCode(204)
  dismissReports(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(dismissQaReportsSchema)) body: DismissQaReportsInput,
  ) {
    return this.reports.dismiss(user, body);
  }
}

/** "Người giúp đỡ" count on a member's profile; any signed-in approved member (global guard). */
@ApiTags('qa')
@Controller('members')
export class QaHelperController {
  constructor(private readonly helpers: QaHelperReader) {}

  @Get(':login/qa-helper')
  stats(@Param('login', loginPipe) login: string) {
    return this.helpers.statsFor(login).then((data) => ({ data }));
  }
}
