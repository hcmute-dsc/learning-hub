import { Module } from '@nestjs/common';
import { SpacedReviewController } from './spaced-review.controller';
import { SpacedReviewRepository } from './spaced-review.repository';
import { SpacedReviewService } from './spaced-review.service';

/**
 * "Ôn tập 5 phút" (learning-hub#141): spaced repetition of glossary terms and quiz questions.
 * Reads the catalog and progress tables itself and reuses the pure glossary and quiz rules
 * of `catalog` and `submissions`; no module depends on it. Not counted on the leaderboard.
 */
@Module({
  controllers: [SpacedReviewController],
  providers: [SpacedReviewRepository, SpacedReviewService],
})
export class SpacedReviewModule {}
