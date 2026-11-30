import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../../infrastructure/prisma/errors';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { newId } from '../../../infrastructure/ids';
import type { EnrollmentFacts } from './reminder-rules';

/** Everything the daily job needs to decide about one member (reminder-rules.ts). */
export interface MemberFacts {
  userId: string;
  /** last lesson completed or submission, any track; null when none */
  lastLearnedAt: Date | null;
  enrollments: EnrollmentFacts[];
}

/**
 * Reads for the study reminder job (learning-hub#136) and the only code that writes
 * `study_reminders`. One pass over every active enrollment is fine at club size
 * (hundreds of members); "learned" means a lesson completed or a submission, the same
 * activity the profile counts.
 */
@Injectable()
export class StudyReminderRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Members who keep reminders on (users.study_reminders), are active, and have at least
   * one active enrollment in an active track.
   */
  async candidates(): Promise<MemberFacts[]> {
    const rows = await this.prisma.$queryRaw<
      { user_id: string; track_id: string; enrolled_at: Date; last_activity_at: Date | null }[]
    >`
      SELECT e.user_id, e.track_id, e.enrolled_at,
             GREATEST(
               (SELECT max(lp.completed_at)
                  FROM lesson_progress lp
                  JOIN lessons ls ON ls.id = lp.lesson_id
                  JOIN modules m ON m.id = ls.module_id
                 WHERE lp.user_id = e.user_id AND m.track_id = e.track_id),
               (SELECT max(s.submitted_at)
                  FROM submissions s
                  JOIN exercises x ON x.id = s.exercise_id
                  JOIN modules m ON m.id = x.module_id
                 WHERE s.user_id = e.user_id AND m.track_id = e.track_id)
             ) AS last_activity_at
        FROM enrollments e
        JOIN users u ON u.id = e.user_id
        JOIN tracks t ON t.id = e.track_id
       WHERE e.status = 'active' AND t.status = 'active'
         AND u.status = 'active' AND u.deleted_at IS NULL AND u.study_reminders`;
    if (!rows.length) return [];

    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const [learned, sent] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; at: Date | null }[]>`
        SELECT u.id,
               GREATEST(
                 (SELECT max(completed_at) FROM lesson_progress WHERE user_id = u.id),
                 (SELECT max(submitted_at) FROM submissions WHERE user_id = u.id)
               ) AS at
          FROM users u
         WHERE u.id = ANY(${userIds}::uuid[])`,
      this.prisma.studyReminder.findMany({
        where: { userId: { in: userIds } },
        select: { userId: true, trackId: true, sentAt: true },
      }),
    ]);

    const members = new Map<string, MemberFacts>();
    for (const l of learned)
      members.set(l.id, { userId: l.id, lastLearnedAt: l.at, enrollments: [] });
    for (const r of rows) {
      members.get(r.user_id)?.enrollments.push({
        trackId: r.track_id,
        enrolledAt: r.enrolled_at,
        lastActivityAt: r.last_activity_at,
        remindersSentAt: sent
          .filter((s) => s.userId === r.user_id && s.trackId === r.track_id)
          .map((s) => s.sentAt),
      });
    }
    return [...members.values()];
  }

  /**
   * The member's active mentor in this track (mentor_assignments, US-11), when that
   * mentor still is one: active account and the mentor role (as mentorship/mentor-queries).
   */
  async activeMentor(
    userId: string,
    trackId: string,
  ): Promise<{ login: string; name: string } | null> {
    const row = await this.prisma.mentorAssignment.findFirst({
      where: {
        menteeId: userId,
        trackId,
        status: 'active',
        mentor: {
          status: 'active',
          deletedAt: null,
          roles: { some: { role: { code: 'mentor' } } },
        },
      },
      select: { mentor: { select: { githubLogin: true, displayName: true } } },
    });
    return row?.mentor ? { login: row.mentor.githubLogin, name: row.mentor.displayName } : null;
  }

  /**
   * Claim today's reminder for the member. false when a row for (member, day) exists:
   * another API process or an earlier run today already sent it.
   */
  async claim(userId: string, trackId: string, day: string, sentAt: Date): Promise<boolean> {
    try {
      await this.prisma.studyReminder.create({
        data: { id: newId(), userId, trackId, day: new Date(`${day}T00:00:00Z`), sentAt },
      });
      return true;
    } catch (err) {
      if (isUniqueViolation(err)) return false;
      throw err;
    }
  }
}
