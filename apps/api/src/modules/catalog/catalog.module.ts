import { Module } from '@nestjs/common';
import { CatalogReader } from './catalog.reader';
import { CatalogService } from './catalog.service';
import { CatalogWriter } from './catalog.writer';
import { TrackDownloadsController } from './track-downloads.controller';
import { TrackDownloadsService } from './track-downloads.service';
import { TracksController } from './tracks.controller';

@Module({
  controllers: [TracksController, TrackDownloadsController],
  providers: [CatalogService, CatalogReader, CatalogWriter, TrackDownloadsService],
  exports: [CatalogService, CatalogReader, CatalogWriter],
})
export class CatalogModule {}
