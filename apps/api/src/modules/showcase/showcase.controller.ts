import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  publishShowcaseSchema,
  showcaseQuerySchema,
  type PublishShowcaseData,
  type ShowcaseQuery,
} from '@hub/shared';
import { z } from 'zod';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { ShowcaseService } from './showcase.service';

const idPipe = new ZodPipe(z.string().uuid());

/**
 * The showcase (learning-hub#140, BACKEND-DESIGN). Every endpoint is for any signed-in
 * member on purpose, like the rest of the hub: each member only publishes their own
 * capstone, and the service lets only the owner or an admin take an entry down.
 */
@ApiTags('showcase')
@Controller('showcase')
export class ShowcaseController {
  constructor(private readonly showcase: ShowcaseService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(showcaseQuerySchema)) query: ShowcaseQuery,
  ) {
    return this.showcase.list(user, query).then((data) => ({ data }));
  }

  @Get('capstones/:exerciseId')
  mine(@CurrentUser() user: AuthUser, @Param('exerciseId', idPipe) exerciseId: string) {
    return this.showcase.mine(user, exerciseId).then((data) => ({ data }));
  }

  @Put('capstones/:exerciseId')
  publish(
    @CurrentUser() user: AuthUser,
    @Param('exerciseId', idPipe) exerciseId: string,
    @Body(new ZodPipe(publishShowcaseSchema)) body: PublishShowcaseData,
  ) {
    return this.showcase.publish(user, exerciseId, body).then((data) => ({ data }));
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', idPipe) id: string) {
    return this.showcase.remove(user, id);
  }
}
