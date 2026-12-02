import {
  MENTOR_PATH_MIN_HELPFUL_ANSWERS,
  MENTOR_PATH_MIN_HELPFUL_PEER_REVIEWS,
  type MentorApplicationStatus,
  type MentorPathCondition,
  type MentorPathState,
  type MentorPathView,
} from '@hub/shared';

/**
 * Rules of the member → mentor path (learning-hub#143, BACKEND-DESIGN "Mentor path").
 * Pure functions, tested in mentor-path-rules.spec.ts; the service only loads the facts.
 */

/** What we know about one member and one track. */
export interface MentorPathFacts {
  trackCompleted: boolean;
  /** answers in Hỏi đáp marked helpful, club-wide (QaHelperReader) */
  helpfulAnswers: number;
  /** peer reviews given that were marked helpful, club-wide (PeerReviewStatsReader) */
  helpfulPeerReviews: number;
}

export const MENTOR_PATH_MINIMUMS = {
  helpfulAnswers: MENTOR_PATH_MIN_HELPFUL_ANSWERS,
  helpfulPeerReviews: MENTOR_PATH_MIN_HELPFUL_PEER_REVIEWS,
};

/** The suggested conditions, in the order the member reads them, and how far they are. */
export function mentorPathConditions(
  f: MentorPathFacts,
  min = MENTOR_PATH_MINIMUMS,
): MentorPathCondition[] {
  const condition = (key: MentorPathCondition['key'], have: number, need: number) => ({
    key,
    have,
    need,
    met: have >= need,
  });
  return [
    condition('track_completed', f.trackCompleted ? 1 : 0, 1),
    condition('helpful_answers', f.helpfulAnswers, min.helpfulAnswers),
    condition('helpful_peer_reviews', f.helpfulPeerReviews, min.helpfulPeerReviews),
  ];
}

export function isEligible(conditions: MentorPathCondition[]): boolean {
  return conditions.every((c) => c.met);
}

/**
 * What the member can do for one track. A mentor of the track never sees the button, even
 * with an old pending application; a pending one hides it until an admin decides.
 */
export function mentorPathState(f: {
  eligible: boolean;
  isTrackMentor: boolean;
  hasPending: boolean;
}): MentorPathState {
  if (f.isTrackMentor) return 'mentor';
  if (f.hasPending) return 'pending';
  return f.eligible ? 'can_apply' : 'not_eligible';
}

/** Why "Đăng ký làm mentor" is refused in this state, or null when it is allowed. */
export function applyRefusal(state: MentorPathState): string | null {
  switch (state) {
    case 'mentor':
      return 'Bạn đang là mentor của track này rồi.';
    case 'pending':
      return 'Bạn đã có đơn đang chờ duyệt cho track này.';
    case 'not_eligible':
      return 'Bạn chưa đủ điều kiện đăng ký làm mentor cho track này.';
    case 'can_apply':
      return null;
  }
}

export const ALREADY_DECIDED = 'Đơn này đã được xử lý rồi. Tải lại trang để xem kết quả.';

/** Why an admin cannot approve this application now, or null. */
export function approveRefusal(f: {
  status: string;
  trackActive: boolean;
  applicantActive: boolean;
  isTrackMentor: boolean;
}): string | null {
  if (f.status !== 'pending') return ALREADY_DECIDED;
  if (!f.trackActive) return 'Track này đã được lưu trữ, không giao mentor được nữa.';
  if (!f.applicantActive) return 'Tài khoản này đang không hoạt động, không duyệt được.';
  if (f.isTrackMentor) {
    return 'Thành viên này đã phụ trách track này rồi. Hãy từ chối đơn với ghi chú.';
  }
  return null;
}

/** One application of the member, newest first when passed to buildMentorPathView. */
export interface OwnApplication {
  trackId: string;
  status: string;
  createdAt: Date;
  decidedAt: Date | null;
  decisionNote: string | null;
}

/**
 * The member's card: conditions (the counts are club-wide, so the same for every track)
 * and one line per completed active track with what they can do there.
 */
export function buildMentorPathView(f: {
  helpfulAnswers: number;
  helpfulPeerReviews: number;
  /** completed or currently-mentored tracks that are still active, catalog order */
  tracks: { id: string; slug: string; title: string; completedAt: Date | null }[];
  mentoringTrackIds: Set<string>;
  /** newest first */
  applications: OwnApplication[];
}): MentorPathView {
  const facts = { helpfulAnswers: f.helpfulAnswers, helpfulPeerReviews: f.helpfulPeerReviews };
  return {
    conditions: mentorPathConditions({
      ...facts,
      trackCompleted: f.tracks.some((t) => t.completedAt !== null),
    }),
    tracks: f.tracks.map((track) => {
      const mine = f.applications.filter((a) => a.trackId === track.id);
      const last = mine[0] ?? null;
      const eligible = isEligible(
        mentorPathConditions({ ...facts, trackCompleted: track.completedAt !== null }),
      );
      return {
        slug: track.slug,
        title: track.title,
        completedAt: track.completedAt?.toISOString() ?? null,
        state: mentorPathState({
          eligible,
          isTrackMentor: f.mentoringTrackIds.has(track.id),
          hasPending: mine.some((a) => a.status === 'pending'),
        }),
        lastApplication: last && {
          status: last.status as MentorApplicationStatus,
          createdAt: last.createdAt.toISOString(),
          decidedAt: last.decidedAt?.toISOString() ?? null,
          note: last.decisionNote,
        },
      };
    }),
  };
}
