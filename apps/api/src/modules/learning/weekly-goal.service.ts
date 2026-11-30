import { Injectable } from '@nestjs/common';
import type { VacationWeek, WeeklyGoal } from '@hub/shared';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { ExerciseStateService } from '../submissions/exercise-state.service';
import { UsersService } from '../users/users.service';
import { LessonProgressRepository } from './lesson-progress.repository';
import {
  addWeeks,
  canCancelVacation,
  canTakeVacation,
  countByWeek,
  goalForWeek,
  vacationMonth,
  weekStartOf,
  weeklyChain,
} from './weekly-goal';
import { WeeklyGoalRepository } from './weekly-goal.repository';

/**
 * Weekly goal and "nghỉ phép" weeks (PRD F12, learning-hub#135). The rules are in
 * weekly-goal.ts; this class loads the data. Like badges and the streak, everything is
 * hidden (null) when the member turned achievements off in /settings, and they cannot
 * change the goal then either.
 */
@Injectable()
export class WeeklyGoalService {
  constructor(
    private readonly goals: WeeklyGoalRepository,
    private readonly lessonProgress: LessonProgressRepository,
    private readonly exerciseStates: ExerciseStateService,
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  /** GET /me/weekly-goal. null when achievements are hidden. */
  async mine(userId: string): Promise<WeeklyGoal | null> {
    if (!(await this.users.showsAchievements(userId))) return null;
    return this.view(userId);
  }

  /** PUT /me/weekly-goal: the new goal applies from this week on. */
  async setTarget(userId: string, target: number): Promise<WeeklyGoal> {
    await this.ensureShown(userId);
    await this.goals.setGoal(userId, weekStartOf(this.clock.now()), target);
    return this.view(userId);
  }

  /** POST /me/weekly-goal/vacation: uses the monthly pass for this week or the next. */
  async takeVacation(userId: string, which: VacationWeek): Promise<WeeklyGoal> {
    await this.ensureShown(userId);
    const before = await this.view(userId);
    const week = which === 'current' ? before.weekStart : addWeeks(before.weekStart, 1);
    // the view also counts the passes the system used on its own (weeklyChain)
    if (!before.canTakeVacation[which] || !(await this.goals.addVacation(userId, week))) {
      throw DomainError.conflict('The vacation pass for this month is already used');
    }
    return this.view(userId);
  }

  /** DELETE /me/weekly-goal/vacation/:weekStart: only before the week starts. */
  async cancelVacation(userId: string, weekStart: string): Promise<WeeklyGoal> {
    await this.ensureShown(userId);
    if (!canCancelVacation(weekStart, weekStartOf(this.clock.now()))) {
      throw DomainError.conflict('A vacation week that has started cannot be cancelled');
    }
    if (!(await this.goals.removeVacation(userId, weekStart))) {
      throw DomainError.notFound('Vacation week');
    }
    return this.view(userId);
  }

  private async ensureShown(userId: string): Promise<void> {
    if (!(await this.users.showsAchievements(userId))) {
      throw DomainError.forbidden('Turn achievements on in settings to use the weekly goal');
    }
  }

  private async view(userId: string): Promise<WeeklyGoal> {
    const [goals, vacations, lessons, exercises] = await Promise.all([
      this.goals.goalsOf(userId),
      this.goals.vacationsOf(userId),
      this.lessonProgress.completedAtFor(userId),
      this.exerciseStates.firstCompletionsOf(userId),
    ]);
    const currentWeek = weekStartOf(this.clock.now());
    const nextWeek = addWeeks(currentWeek, 1);
    const counts = countByWeek([...lessons, ...exercises]);
    const { chain, autoVacations } = weeklyChain({
      counts,
      goals,
      vacations: new Set(vacations),
      currentWeek,
    });
    // a pass the system used is gone too, so the member cannot spend that month twice
    const usedPasses = [...vacations, ...autoVacations];
    const shownMonths = [vacationMonth(currentWeek), vacationMonth(nextWeek)];
    return {
      target: goalForWeek(goals, currentWeek),
      weekStart: currentWeek,
      done: counts.get(currentWeek) ?? 0,
      onVacation: vacations.includes(currentWeek),
      chain,
      vacations: vacations.filter((week) => week >= currentWeek),
      autoVacations: autoVacations
        .filter((week) => shownMonths.includes(vacationMonth(week)))
        .sort(),
      canTakeVacation: {
        current: canTakeVacation(currentWeek, usedPasses),
        next: canTakeVacation(nextWeek, usedPasses),
      },
    };
  }
}
