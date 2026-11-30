import { Module } from '@nestjs/common';
import { SubmissionsModule } from '../submissions/submissions.module';
import { UsersModule } from '../users/users.module';
import { PeerReviewsController } from './peer-reviews.controller';
import { PeerReviewsService } from './peer-reviews.service';

/**
 * Peer review of project submissions (learning-hub#142). Owns `peer_reviews`. Depends on
 * submissions (rubric, who submitted, who completed) and users (names for staff); nothing
 * depends on it. The bell and audit listen to PeerReviewEvents.
 *
 *   peer-review-rules.ts    who may give, read, report; rubric match; anonymity (pure)
 *   peer-reviews.events.ts  Given / Reported / Hidden
 */
@Module({
  imports: [SubmissionsModule, UsersModule],
  controllers: [PeerReviewsController],
  providers: [PeerReviewsService],
})
export class PeerReviewsModule {}
