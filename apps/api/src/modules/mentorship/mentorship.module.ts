import { Module } from '@nestjs/common';
import { AdminMentorsController, TrackMentorsController } from './track-mentors.controller';
import { MenteeMentorsService } from './mentee-mentors.service';
import { MentorTracksReader } from './mentor-tracks.reader';
import { TrackMentorsService } from './track-mentors.service';

/**
 * Mentorship (E8, learning-hub#120): which mentors look after which track (`track_mentors`)
 * and which mentor each member has in a track (`mentor_assignments`, US-11). Audit entries
 * come from MentorshipEvents. Other modules read a mentor's tracks via MentorTracksReader;
 * the member→mentor path (#143) opens rows through TrackMentorsService.assign.
 */
@Module({
  controllers: [AdminMentorsController, TrackMentorsController],
  providers: [TrackMentorsService, MenteeMentorsService, MentorTracksReader],
  exports: [MentorTracksReader, TrackMentorsService],
})
export class MentorshipModule {}
