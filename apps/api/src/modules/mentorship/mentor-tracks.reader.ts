import { Injectable } from '@nestjs/common';
import type { MentorTraineeStatus } from '@hub/shared';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CURRENT_MENTOR, PERSON } from './mentor-queries';

export interface MentorTrack {
  id: string;
  slug: string;
  title: string;
}

/**
 * Active tracks a mentor is in charge of today (`track_mentors`, learning-hub#120), for
 * modules that scope a mentor's lists to their tracks (Q&A "Chưa có trả lời", #139).
 * Ended assignments and archived tracks are left out.
 */
@Injectable()
export class MentorTracksReader {
  constructor(private readonly prisma: PrismaService) {}

  async activeFor(mentorId: string): Promise<MentorTrack[]> {
    const rows = await this.prisma.trackMentor.findMany({
      where: { mentorId, endedAt: null, track: { status: 'active' } },
      orderBy: { track: { position: 'asc' } },
      select: { track: { select: { id: true, slug: true, title: true } } },
    });
    return rows.map((r) => r.track);
  }

  /**
   * Active tracks where the member is "Mentor tập sự" today (learning-hub#143), with the
   * guide, for the label on their profile. Empty when they are not, or no longer a mentor.
   */
  async traineeTracks(mentorId: string): Promise<MentorTraineeStatus['tracks']> {
    const rows = await this.prisma.trackMentor.findMany({
      where: {
        mentorId,
        endedAt: null,
        trainee: true,
        track: { status: 'active' },
        mentor: CURRENT_MENTOR,
      },
      orderBy: { track: { position: 'asc' } },
      select: {
        track: { select: { slug: true, title: true } },
        guideMentor: { select: PERSON },
      },
    });
    return rows.map((r) => ({ ...r.track, guide: r.guideMentor }));
  }
}
