import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  TRACK_SLUG_PATTERN,
  cohortCodeSchema,
  cohortQuerySchema,
  createCohortSchema,
  joinCohortSchema,
  updateCohortSchema,
  type CreateCohortInput,
  type UpdateCohortInput,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser, Roles } from '../../../common/auth.decorators';
import { ZodPipe } from '../../../common/zod';
import { EnrollmentService } from '../enrollment.service';
import { CohortsService } from './cohorts.service';

const idPipe = new ZodPipe(z.string().uuid());
const slugPipe = new ZodPipe(z.string().max(80).regex(TRACK_SLUG_PATTERN));

/** "Đợt học" tab of the admin area (learning-hub#134): admin only. */
@ApiTags('admin')
@Roles('admin')
@Controller('admin/cohorts')
export class AdminCohortsController {
  constructor(private readonly cohorts: CohortsService) {}

  @Get()
  list() {
    return this.cohorts.adminView().then((data) => ({ data }));
  }

  @Post()
  @HttpCode(204)
  create(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodPipe(createCohortSchema)) body: CreateCohortInput,
  ) {
    return this.cohorts.create(actor.id, body);
  }

  @Put(':id')
  @HttpCode(204)
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateCohortSchema)) body: UpdateCohortInput,
  ) {
    return this.cohorts.update(actor.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() actor: AuthUser, @Param('id', idPipe) id: string) {
    return this.cohorts.remove(actor.id, id);
  }
}

/** A track's cohort for any signed-in member: their own, or any one for mentors and admins. */
@ApiTags('learning')
@Controller('tracks/:slug/cohort')
export class TrackCohortController {
  constructor(
    private readonly cohorts: CohortsService,
    private readonly enrollments: EnrollmentService,
  ) {}

  @Get()
  page(
    @CurrentUser() user: AuthUser,
    @Param('slug', slugPipe) slug: string,
    @Query(new ZodPipe(cohortQuerySchema)) query: { code?: string },
  ) {
    return this.cohorts.page(user, slug, query.code).then((data) => ({ data }));
  }

  /** What the invitation link /tracks/<slug>?cohort=<code> shows. */
  @Get('invite')
  invite(
    @CurrentUser() user: AuthUser,
    @Param('slug', slugPipe) slug: string,
    @Query('code', new ZodPipe(cohortCodeSchema)) code: string,
  ) {
    return this.cohorts.invite(user.id, slug, code).then((data) => ({ data }));
  }

  /** Joins the cohort, enrolling first when needed (same checks as enrolling with a cohort). */
  @Post()
  @HttpCode(204)
  async join(
    @CurrentUser() user: AuthUser,
    @Param('slug', slugPipe) slug: string,
    @Body(new ZodPipe(joinCohortSchema)) body: { code: string },
  ) {
    await this.enrollments.enroll(user.id, slug, body.code);
  }
}

/** The signed-in member's cohorts, for the chips on the dashboard and the track page. */
@ApiTags('learning')
@Controller('me/cohorts')
export class MyCohortsController {
  constructor(private readonly cohorts: CohortsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.cohorts.myChips(user.id).then((data) => ({ data }));
  }
}
