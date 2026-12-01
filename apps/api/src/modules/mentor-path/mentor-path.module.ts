import { Module } from '@nestjs/common';
import { LearningModule } from '../learning/learning.module';
import { MentorshipModule } from '../mentorship/mentorship.module';
import { PeerReviewsModule } from '../peer-reviews/peer-reviews.module';
import { QaModule } from '../qa/qa.module';
import { UsersModule } from '../users/users.module';
import {
  AdminMentorApplicationsController,
  MentorTraineeController,
  MyMentorPathController,
} from './mentor-path.controller';
import { MentorPathService } from './mentor-path.service';

/**
 * Member → mentor path (learning-hub#143): table `mentor_applications`. Reads completed
 * tracks (`learning`), helpful answers (`qa`) and helpful peer reviews (`peer-reviews`);
 * an approval goes through `users` (role) and `mentorship` (track, "Mentor tập sự"). No
 * module imports this one. The applicant's bell and audit entries come from MentorPathEvents.
 */
@Module({
  imports: [LearningModule, QaModule, PeerReviewsModule, MentorshipModule, UsersModule],
  controllers: [MyMentorPathController, AdminMentorApplicationsController, MentorTraineeController],
  providers: [MentorPathService],
})
export class MentorPathModule {}
