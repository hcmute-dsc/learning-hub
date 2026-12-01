import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  TRACK_DOC_PAGES,
  trackListQuerySchema,
  type TrackDocPage,
  type TrackListQuery,
} from '@hub/shared';
import { z } from 'zod';
import { Public } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { CatalogService } from './catalog.service';

const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
const pageSchema = z.enum(TRACK_DOC_PAGES);

/**
 * The catalog is public (learning-hub#165): visitors who are not signed in see the
 * track list and each track's overview, like a Udemy or Coursera course page. These
 * reads return titles, summaries and track pages only; lesson and exercise bodies stay
 * behind sign-in (LessonsController, ExercisesController). The full list of public
 * routes is pinned in common/public-routes.spec.ts.
 */
@ApiTags('catalog')
@Public()
@Controller('tracks')
export class TracksController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query(new ZodPipe(trackListQuerySchema)) query: TrackListQuery) {
    return this.catalog.listTracks(query);
  }

  /** Declared before `:slug` so `/tracks/tags` is not read as a track slug. */
  @Get('tags')
  tags() {
    return this.catalog.listTags().then((data) => ({ data }));
  }

  @Get(':slug')
  get(@Param('slug', new ZodPipe(slugSchema)) slug: string) {
    return this.catalog.getTrack(slug).then((data) => ({ data }));
  }

  /** "Cài đặt" (setup) or "Tài liệu thêm" (resources) of a track (learning-hub#44). */
  @Get(':slug/docs/:page')
  doc(
    @Param('slug', new ZodPipe(slugSchema)) slug: string,
    @Param('page', new ZodPipe(pageSchema)) page: TrackDocPage,
  ) {
    return this.catalog.getTrackDoc(slug, page).then((data) => ({ data }));
  }

  /** "Từ vựng": the track's glossary.yaml and where each term is taught (learning-hub#106). */
  @Get(':slug/glossary')
  glossary(@Param('slug', new ZodPipe(slugSchema)) slug: string) {
    return this.catalog.getTrackGlossary(slug).then((data) => ({ data }));
  }
}
