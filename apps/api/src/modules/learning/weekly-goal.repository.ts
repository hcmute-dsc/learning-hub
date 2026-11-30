import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import type { GoalChange } from './weekly-goal';

/** "YYYY-MM-DD" ↔ the Date Prisma uses for a DATE column (midnight UTC). */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** The only code that reads or writes `weekly_goals` and `vacation_weeks` (learning-hub#135). */
@Injectable()
export class WeeklyGoalRepository {
  constructor(private readonly prisma: PrismaService) {}

  async goalsOf(userId: string): Promise<GoalChange[]> {
    const rows = await this.prisma.weeklyGoal.findMany({
      where: { userId },
      orderBy: { weekStart: 'asc' },
      select: { weekStart: true, target: true },
    });
    return rows.map((r) => ({ weekStart: toDay(r.weekStart), target: r.target }));
  }

  /** Sets the goal from this week on; changing it twice in a week keeps the last one. */
  async setGoal(userId: string, weekStart: string, target: number): Promise<void> {
    const key = { userId, weekStart: toDate(weekStart) };
    await this.prisma.weeklyGoal.upsert({
      where: { userId_weekStart: key },
      create: { ...key, target },
      update: { target },
    });
  }

  /** Mondays of the member's vacation weeks, oldest first. */
  async vacationsOf(userId: string): Promise<string[]> {
    const rows = await this.prisma.vacationWeek.findMany({
      where: { userId },
      orderBy: { weekStart: 'asc' },
      select: { weekStart: true },
    });
    return rows.map((r) => toDay(r.weekStart));
  }

  /**
   * Stores a vacation week. false when the week or its month is already taken, also when
   * a parallel request stored one first (unique index per month in the migration).
   */
  async addVacation(userId: string, weekStart: string): Promise<boolean> {
    try {
      await this.prisma.vacationWeek.create({ data: { userId, weekStart: toDate(weekStart) } });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }

  /** false when there was no such vacation week. */
  async removeVacation(userId: string, weekStart: string): Promise<boolean> {
    const { count } = await this.prisma.vacationWeek.deleteMany({
      where: { userId, weekStart: toDate(weekStart) },
    });
    return count === 1;
  }
}
