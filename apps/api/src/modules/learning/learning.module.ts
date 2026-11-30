import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { UsersModule } from '../users/users.module';
import { AchievementListener } from './achievement.listener';
import { AchievementService } from './achievement.service';
import { AchievementsController } from './achievements.controller';
import { BadgeRepository } from './badge.repository';
import { CompletedTracksReader } from './completed-tracks.reader';
import { CohortRepository } from './cohorts/cohort.repository';
import {
  AdminCohortsController,
  MyCohortsController,
  TrackCohortController,
} from './cohorts/cohorts.controller';
import { CohortsService } from './cohorts/cohorts.service';
import { CompletionListener } from './completion.listener';
import { EnrollmentRepository } from './enrollment.repository';
import { EnrollmentService } from './enrollment.service';
import { EnrollmentsController } from './enrollments.controller';
import { LessonProgressRepository } from './lesson-progress.repository';
import { LessonService } from './lesson.service';
import { LessonsController } from './lessons.controller';
import { MembersController } from './members.controller';
import { MyEnrollmentsController } from './my-enrollments.controller';
import { ProfileService } from './profile.service';
import { ProgressService } from './progress.service';
import { StudyReminderJob } from './study-reminders/study-reminder.job';
import { StudyReminderRepository } from './study-reminders/study-reminder.repository';
import { StudyRemindersService } from './study-reminders/study-reminders.service';
import { WeeklyGoalRepository } from './weekly-goal.repository';
import { WeeklyGoalService } from './weekly-goal.service';
import { WeeklyGoalsController } from './weekly-goals.controller';

/**
 * E4: enrollments, lesson pages, lesson progress, track progress, "continue" item.
 * F12: badges and the learning streak (achievement.service.ts), the weekly goal with
 * "nghỉ phép" weeks (weekly-goal.service.ts, learning-hub#135).
 * Đợt học (learning-hub#134, cohorts/): cohorts with weekly milestones, kept here because
 * `enrollments.cohort` holds the cohort code and joining is enrolling.
 * learning-hub#136: daily study reminders (study-reminders/), started from main.ts.
 * Also the member profile (/members/:login), which adds user facts from users.
 * Depends on catalog (content), submissions (exercise states) and users. Used by reviews,
 * for the lesson-progress dates behind "inactive mentees" (LessonProgressRepository), and
 * by certificates, which read completed tracks (CompletedTracksReader). Learning imports neither.
 */
@Module({
  imports: [CatalogModule, SubmissionsModule, UsersModule],
  controllers: [
    EnrollmentsController,
    MyEnrollmentsController,
    LessonsController,
    MembersController,
    AchievementsController,
    WeeklyGoalsController,
    AdminCohortsController,
    TrackCohortController,
    MyCohortsController,
  ],
  providers: [
    EnrollmentRepository,
    LessonProgressRepository,
    ProgressService,
    EnrollmentService,
    LessonService,
    ProfileService,
    CompletionListener,
    BadgeRepository,
    AchievementService,
    AchievementListener,
    CompletedTracksReader,
    WeeklyGoalRepository,
    WeeklyGoalService,
    CohortRepository,
    CohortsService,
    StudyReminderRepository,
    StudyRemindersService,
    StudyReminderJob,
  ],
  exports: [LessonProgressRepository, CompletedTracksReader],
})
export class LearningModule {}
