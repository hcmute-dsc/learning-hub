import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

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
}
