import { Module } from '@nestjs/common';
import { ClubWeekReader } from './club-week.reader';
import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardRepository } from './leaderboard.repository';
import { LeaderboardService } from './leaderboard.service';

/**
 * E14 opt-in leaderboard (ADR-08). Reads users, submissions, exercises and reviews with
 * one counting query and stores nothing. Imports no other business module.
 * ClubWeekReader reads the facts of the weekly club digest (learning-hub#137), with the
 * same opt-in rule.
 */
@Module({
  controllers: [LeaderboardController],
  providers: [LeaderboardRepository, LeaderboardService, ClubWeekReader],
  exports: [LeaderboardService, ClubWeekReader],
})
export class LeaderboardModule {}
