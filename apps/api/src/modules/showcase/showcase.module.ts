import { Module } from '@nestjs/common';
import { ShowcaseController } from './showcase.controller';
import { ShowcaseService } from './showcase.service';

/**
 * Capstone projects on /showcase (learning-hub#140): table `showcase_entries`. Reads the
 * capstone flag of `exercises` and the member's approved `submissions`, never writes them.
 * Audit entries come from ShowcaseEvents.
 */
@Module({
  controllers: [ShowcaseController],
  providers: [ShowcaseService],
})
export class ShowcaseModule {}
