import type { AdminMentorRow, PersonRef } from '@hub/shared';
import { DomainError } from '../../common/errors';

/**
 * Rules for "mentor phụ trách track" (learning-hub#120). Pure functions, tested in
 * track-mentor-rules.spec.ts; the service only loads rows and calls these.
 */

/** The account an admin wants to put in charge of a track. */
export interface MentorCandidate {
  status: string;
  deletedAt: Date | null;
  roles: string[];
}

/**
 * Only an active account with the mentor role can look after a track. Admin alone is not
 * enough: an admin who also mentors gets the mentor role on "Thành viên" first, so the
 * mentor list stays the list of people who actually mentor.
 */
export function assertCanMentorTrack(candidate: MentorCandidate | null): void {
  if (!candidate || candidate.deletedAt) throw DomainError.notFound('Mentor');
  if (candidate.status !== 'active') {
    throw DomainError.conflict('Tài khoản này đang không hoạt động, không gán làm mentor được.');
  }
  if (!candidate.roles.includes('mentor')) {
    throw DomainError.conflict(
      'Tài khoản này chưa có vai trò mentor. Cấp vai trò ở trang Thành viên trước.',
    );
  }
}

/**
 * The guide of a "Mentor tập sự" (learning-hub#143): a current mentor of the same track,
 * not the trainee themself. `guideInTrack` is false when the guide has no open row on the
 * track or lost the mentor role.
 */
export function assertCanGuide(f: {
  mentorId: string;
  guideMentorId: string;
  guideInTrack: boolean;
}): void {
  if (f.guideMentorId === f.mentorId) {
    throw DomainError.conflict('Mentor tập sự không tự hướng dẫn mình được. Chọn mentor khác.');
  }
  if (!f.guideInTrack) {
    throw DomainError.conflict('Mentor hướng dẫn phải đang phụ trách track này.');
  }
}

/** One open `track_mentors` row with what the page needs from its track. */
export interface OpenTrackMentor {
  mentorId: string;
  startedAt: Date;
  track: { slug: string; title: string; position: number };
  /** "Mentor tập sự" (#143); left out = full mentor */
  trainee?: boolean;
  guideMentor?: PersonRef | null;
}

/**
 * Rows of /admin/mentors: every mentor (even with no track yet, so the admin sees who is
 * free), by name; their tracks in catalog order; mentees counted per mentor.
 */
export function toAdminMentorRows(
  mentors: PersonRef[],
  open: OpenTrackMentor[],
  activeMentees: Map<string, number>,
): AdminMentorRow[] {
  return [...mentors]
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'))
    .map((mentor) => ({
      mentor,
      tracks: open
        .filter((row) => row.mentorId === mentor.id)
        .sort((a, b) => a.track.position - b.track.position)
        .map((row) => ({
          slug: row.track.slug,
          title: row.track.title,
          since: row.startedAt.toISOString(),
          trainee: row.trainee ?? false,
          guide: row.guideMentor ?? null,
        })),
      activeMentees: activeMentees.get(mentor.id) ?? 0,
    }));
}
