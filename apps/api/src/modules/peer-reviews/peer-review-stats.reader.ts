import { Injectable } from '@nestjs/common';
import { Clock } from '../../infrastructure/clock';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { vnDayStart } from './peer-review-rules';

/**
 * Numbers about the peer reviews a member gave (learning-hub#142), for their profile and
 * later the member → mentor path (#143). Other modules use this instead of reading
 * `peer_reviews`. Counts only: never texts, submissions or who received the advice.
 */
@Injectable()
export class PeerReviewStatsReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  /**
   * Peer reviews the member gave that the submitter marked "Hữu ích", hidden ones left
   * out. Marks from today (Vietnam time) are counted from tomorrow: they then change many
   * profiles at once, so a submitter cannot mark one and watch whose count goes up.
   */
  helpfulGiven(reviewerId: string): Promise<number> {
    return this.prisma.peerReview.count({
      where: {
        reviewerId,
        hiddenAt: null,
        helpfulAt: { lt: vnDayStart(this.clock.now()) },
      },
    });
  }
}
