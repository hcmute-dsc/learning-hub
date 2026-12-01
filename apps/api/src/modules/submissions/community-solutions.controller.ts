import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { shareSubmissionSchema, type ShareSubmissionInput } from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { CommunitySolutionsService } from './community-solutions.service';

const idPipe = new ZodPipe(z.string().uuid());

/**
 * "Lời giải cộng đồng" (learning-hub#40, BACKEND-DESIGN). No @Roles on purpose: every
 * active member may share their own work and read the list. Who sees the solutions (the
 * exercise completed, or mentor/admin) and who may share (the owner, a finished
 * submission) depend on the data, so CommunitySolutionsService checks them.
 */
@ApiTags('submissions')
@Controller()
export class CommunitySolutionsController {
  constructor(private readonly solutions: CommunitySolutionsService) {}

  @Get('exercises/:id/community-solutions')
  list(@CurrentUser() user: AuthUser, @Param('id', idPipe) id: string) {
    return this.solutions.list(user, id).then((data) => ({ data }));
  }

  @Put('submissions/:id/share')
  share(
    @CurrentUser() user: AuthUser,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(shareSubmissionSchema)) body: ShareSubmissionInput,
  ) {
    return this.solutions.setShared(user, id, body.shared).then((data) => ({ data }));
  }
}
