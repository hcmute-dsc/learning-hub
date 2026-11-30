import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { clubDigestInputSchema, type ClubDigestInput } from '@hub/shared';
import { AuthUser, CurrentUser, Roles } from '../../../common/auth.decorators';
import { ZodPipe } from '../../../common/zod';
import { ClubDigestService } from './club-digest.service';

/**
 * Admin "Bản tin tuần" (learning-hub#137): preview last week's club digest, then post it
 * or edit it on Discord. Both actions are written to the audit log.
 */
@ApiTags('admin')
@Controller('admin/club-digest')
export class ClubDigestController {
  constructor(private readonly digest: ClubDigestService) {}

  @Get()
  @Roles('admin')
  status() {
    return this.digest.status().then((data) => ({ data }));
  }

  @Post('post')
  @Roles('admin')
  @HttpCode(200)
  post(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodPipe(clubDigestInputSchema)) body: ClubDigestInput,
  ) {
    return this.digest.postNow(actor.id, body).then((data) => ({ data }));
  }

  @Post('update')
  @Roles('admin')
  @HttpCode(200)
  update(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodPipe(clubDigestInputSchema)) body: ClubDigestInput,
  ) {
    return this.digest.update(actor.id, body).then((data) => ({ data }));
  }
}
