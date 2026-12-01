import { Controller, Get, Param, Query, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  downloadArchiveSchema,
  downloadBundleSlugSchema,
  downloadFileQuerySchema,
  type DownloadFileQuery,
} from '@hub/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Roles } from '../../common/auth.decorators';
import { ZodPipe } from '../../common/zod';
import { attachmentHeader } from './download-views';
import { TrackDownloadsService, type DownloadAnswer } from './track-downloads.service';

const slugPipe = new ZodPipe(
  z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
);
const ZIP = '.zip';

/**
 * Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): the setup files of a track
 * (docker-compose.yml, setup/…) as a zip or one by one, so members do not need to clone the
 * content repo, which may become private. Signed-in active members only (SECURITY §2):
 * unlike the overview, docs and glossary of /tracks/:slug, these are not public.
 */
@ApiTags('catalog')
@Roles('member')
@Controller('tracks')
export class TrackDownloadsController {
  constructor(private readonly downloads: TrackDownloadsService) {}

  @Get(':slug/downloads')
  list(@Param('slug', slugPipe) slug: string) {
    return this.downloads.list(slug).then((data) => ({ data }));
  }

  /** `GET /tracks/sql-30-days/downloads/setup.zip` → sql-30-days-setup.zip */
  @Get(':slug/downloads/:archive')
  async zip(
    @Param('slug', slugPipe) slug: string,
    @Param('archive', new ZodPipe(downloadArchiveSchema)) archive: string,
    @Res() res: Response,
  ): Promise<void> {
    const answer = await this.downloads.zip(slug, archive.slice(0, -ZIP.length));
    send(res, answer, 'application/zip', true);
  }

  /**
   * One file, e.g. `…/downloads/setup/files/setup/01-schema.sql`. Text files answer as
   * text/plain for the viewer; `?download=1` makes the browser save it.
   */
  @Get(':slug/downloads/:bundle/files/*')
  async file(
    @Param('slug', slugPipe) slug: string,
    @Param('bundle', new ZodPipe(downloadBundleSlugSchema)) bundle: string,
    @Query(new ZodPipe(downloadFileQuerySchema)) query: DownloadFileQuery,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    // Express 4: the part matched by "*" is params[0], already URL-decoded. It is only
    // compared with the stored paths, never used to open a file.
    const path = (req.params as Record<string, string>)[0] ?? '';
    const answer = await this.downloads.file(slug, bundle, path);
    const type = answer.text ? 'text/plain; charset=utf-8' : 'application/octet-stream';
    send(res, answer, type, query.download === '1' || !answer.text);
  }
}

function send(res: Response, answer: DownloadAnswer, type: string, attachment: boolean): void {
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Length', String(answer.bytes.length));
  res.setHeader('Cache-Control', 'private, no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Opened straight in a tab, a file must never run as a page.
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  if (attachment) res.setHeader('Content-Disposition', attachmentHeader(answer.fileName));
  res.end(Buffer.from(answer.bytes));
}
