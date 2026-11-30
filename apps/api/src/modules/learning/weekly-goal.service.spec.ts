import type { Clock } from '../../infrastructure/clock';
import type { ExerciseStateService } from '../submissions/exercise-state.service';
import type { UsersService } from '../users/users.service';
import type { LessonProgressRepository } from './lesson-progress.repository';
import type { GoalChange } from './weekly-goal';
import type { WeeklyGoalRepository } from './weekly-goal.repository';
import { WeeklyGoalService } from './weekly-goal.service';

/** In-memory weekly_goals and vacation_weeks with the same keys as the tables. */
class FakeRepository {
  goals = new Map<string, number>();
  vacations: string[] = [];
  async goalsOf(): Promise<GoalChange[]> {
    return [...this.goals].map(([weekStart, target]) => ({ weekStart, target }));
  }
  async setGoal(_userId: string, weekStart: string, target: number) {
    this.goals.set(weekStart, target);
  }
  async vacationsOf() {
    return [...this.vacations].sort();
  }
  async addVacation(_userId: string, weekStart: string) {
    if (this.vacations.some((w) => w.slice(0, 7) === weekStart.slice(0, 7))) return false;
    this.vacations.push(weekStart);
    return true;
  }
  async removeVacation(_userId: string, weekStart: string) {
    const before = this.vacations.length;
    this.vacations = this.vacations.filter((w) => w !== weekStart);
    return this.vacations.length < before;
  }
}

// Tuesday 01/12/2026 10:00 in Vietnam: the week of Monday 30/11.
const NOW = new Date('2026-12-01T03:00:00Z');

function setup(opts: { show?: boolean; lessons?: Date[]; exercises?: Date[] } = {}) {
  const repo = new FakeRepository();
  const service = new WeeklyGoalService(
    repo as unknown as WeeklyGoalRepository,
    { completedAtFor: async () => opts.lessons ?? [] } as unknown as LessonProgressRepository,
    { firstCompletionsOf: async () => opts.exercises ?? [] } as unknown as ExerciseStateService,
    { showsAchievements: async () => opts.show ?? true } as unknown as UsersService,
    { now: () => NOW } as Clock,
  );
  return { service, repo };
}

describe('WeeklyGoalService', () => {
  it('is hidden, and cannot be changed, when achievements are off', async () => {
    const { service } = setup({ show: false });
    expect(await service.mine('u-1')).toBeNull();
    await expect(service.setTarget('u-1', 3)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.takeVacation('u-1', 'current')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('has no target until the member sets one, and offers both vacation weeks', async () => {
    const { service } = setup();
    expect(await service.mine('u-1')).toEqual({
      target: null,
      weekStart: '2026-11-30',
      done: 0,
      onVacation: false,
      chain: 0,
      vacations: [],
      autoVacations: [],
      canTakeVacation: { current: true, next: true },
    });
  });

  it('counts lessons and exercises of this week toward the goal set this week', async () => {
    const { service, repo } = setup({
      lessons: [new Date('2026-11-30T01:00:00Z'), new Date('2026-11-25T01:00:00Z')],
      exercises: [new Date('2026-12-01T01:00:00Z')],
    });
    const view = await service.setTarget('u-1', 2);
    expect(repo.goals.get('2026-11-30')).toBe(2);
    expect(view).toMatchObject({ target: 2, done: 2, chain: 1 });
  });

  it("uses the month's pass on its own to bridge a missed week, and then offers none", async () => {
    const { service, repo } = setup({
      // a lesson in the week of 16/11, none in the week of 23/11
      lessons: [new Date('2026-11-17T03:00:00Z')],
    });
    repo.goals.set('2026-11-16', 1);
    const view = await service.mine('u-1');
    expect(view).toMatchObject({
      chain: 1,
      autoVacations: ['2026-11-23'],
      // November's pass went to 23/11; December's is still free
      canTakeVacation: { current: false, next: true },
    });
    await expect(service.takeVacation('u-1', 'current')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('uses the pass once per month and lets the member cancel a week not started yet', async () => {
    const { service, repo } = setup();
    // next week starts 07/12: December's pass
    const view = await service.takeVacation('u-1', 'next');
    expect(view.vacations).toEqual(['2026-12-07']);
    // this week's Monday is in November, so November's pass is still free
    expect(view.canTakeVacation).toEqual({ current: true, next: false });
    await service.takeVacation('u-1', 'current');
    await expect(service.takeVacation('u-1', 'current')).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    await expect(service.cancelVacation('u-1', '2026-11-30')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    const after = await service.cancelVacation('u-1', '2026-12-07');
    expect(after.vacations).toEqual(['2026-11-30']);
    expect(after.onVacation).toBe(true);
    expect(repo.vacations).toEqual(['2026-11-30']);
    await expect(service.cancelVacation('u-1', '2026-12-14')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
