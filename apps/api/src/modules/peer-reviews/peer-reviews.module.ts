import { Module } from '@nestjs/common';
import { SubmissionsModule } from '../submissions/submissions.module';
import { UsersModule } from '../users/users.module';
import { PeerFeedbackController } from './peer-feedback.controller';
import { PeerFeedbackService } from './peer-feedback.service';
import { PeerReviewStatsReader } from './peer-review-stats.reader';
import { PeerReviewsController } from './peer-reviews.controller';
import { PeerReviewsService } from './peer-reviews.service';

/**
 * Peer review of project submissions (learning-hub#142). Owns `peer_reviews`. Depends on
 * submissions (rubric, who submitted, who completed) and users (names for staff). The
 * bell and audit listen to PeerReviewEvents; PeerReviewStatsReader is exported for
 * modules that need counts (the member → mentor path, #143).
 *
 *   peer-review-rules.ts    who may give and read; rubric match; anonymity (pure)
 *   peer-feedback-rules.ts  "Hữu ích", report, hide / show again / keep (pure)
 *   peer-reviews.events.ts  Given / Reported / Moderated
 */
@Module({
  imports: [SubmissionsModule, UsersModule],
  controllers: [PeerReviewsController, PeerFeedbackController],
  providers: [PeerReviewsService, PeerFeedbackService, PeerReviewStatsReader],
  exports: [PeerReviewStatsReader],
})
export class PeerReviewsModule {}
