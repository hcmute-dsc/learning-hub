import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { QaController } from './qa.controller';
import { QaService } from './qa.service';

/**
 * "Hỏi đáp" (learning-hub#139): tables `questions` and `answers`. Depends on `catalog` to
 * check the lesson or exercise, and on `submissions` for "has the viewer completed this
 * exercise" (spoilers). The asker's bell and audit entries come from QaEvents.
 */
@Module({
  imports: [CatalogModule, SubmissionsModule],
  controllers: [QaController],
  providers: [QaService],
})
export class QaModule {}
