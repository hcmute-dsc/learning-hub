import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { MentorshipModule } from '../mentorship/mentorship.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { UsersModule } from '../users/users.module';
import { QaController, QaHelperController } from './qa.controller';
import { QaHelperReader } from './qa-helper.reader';
import { QaReportsService } from './qa-reports.service';
import { QaStaffService } from './qa-staff.service';
import { QaService } from './qa.service';

/**
 * "Hỏi đáp" (learning-hub#139): tables `questions`, `answers` and `qa_reports`. Depends on
 * `catalog` to check the lesson or exercise, on `submissions` for "has the viewer completed
 * this exercise" (spoilers), on `mentorship` for a mentor's tracks (unanswered list) and on
 * `users` for the profile login. The asker's bell and audit entries come from QaEvents.
 * QaHelperReader ("Người giúp đỡ" count) is exported for other modules.
 */
@Module({
  imports: [CatalogModule, SubmissionsModule, MentorshipModule, UsersModule],
  controllers: [QaController, QaHelperController],
  providers: [QaService, QaReportsService, QaStaffService, QaHelperReader],
  exports: [QaHelperReader],
})
export class QaModule {}
