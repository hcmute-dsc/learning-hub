import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  WEEK_START_PATTERN,
  vacationRequestSchema,
  weeklyGoalUpdateSchema,
  type VacationRequestInput,
  type WeeklyGoalUpdateInput,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { WeeklyGoalService } from './weekly-goal.service';

/** A real Monday, so a made-up date is a 400 and never reaches the DATE column. */
const weekStartPipe = new ZodPipe(
  z
    .string()
    .regex(WEEK_START_PATTERN)
    .refine((day) => {
      const date = new Date(`${day}T00:00:00Z`);
      // the round trip rejects dates JS rolls over, like 2026-02-30
      return date.getUTCDay() === 1 && date.toISOString().startsWith(day);
    }, 'Not a Monday'),
);

/**
 * The signed-in member's own weekly goal (learning-hub#135), for `/dashboard`. Any
 * signed-in member, on purpose: it only reads and writes the caller's own rows.
 */
@ApiTags('learning')
@Controller('me/weekly-goal')
export class WeeklyGoalsController {
  constructor(private readonly weeklyGoals: WeeklyGoalService) {}

  /** `{ data: null }` when the member hid achievements in /settings. */
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.weeklyGoals.mine(user.id).then((data) => ({ data }));
  }

  @Put()
  set(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(weeklyGoalUpdateSchema)) body: WeeklyGoalUpdateInput,
  ) {
    return this.weeklyGoals.setTarget(user.id, body.target).then((data) => ({ data }));
  }

  @Post('vacation')
  takeVacation(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(vacationRequestSchema)) body: VacationRequestInput,
  ) {
    return this.weeklyGoals.takeVacation(user.id, body.week).then((data) => ({ data }));
  }

  @Delete('vacation/:weekStart')
  cancelVacation(
    @CurrentUser() user: AuthUser,
    @Param('weekStart', weekStartPipe) weekStart: string,
  ) {
    return this.weeklyGoals.cancelVacation(user.id, weekStart).then((data) => ({ data }));
  }
}
