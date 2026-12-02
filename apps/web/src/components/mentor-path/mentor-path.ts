import type { MentorPathCondition, MentorPathTrack, MentorTraineeStatus } from '@hub/shared';

/** Pure helpers for the "Lộ trình lên mentor" card (learning-hub#143), tested in mentor-path.test.ts. */

/** "Có 2/3 câu trả lời Hỏi đáp được đánh dấu hữu ích" */
export function conditionLabel(c: MentorPathCondition): string {
  switch (c.key) {
    case 'track_completed':
      return 'Hoàn thành lộ trình bạn muốn làm mentor';
    case 'helpful_answers':
      return `Có ${Math.min(c.have, c.need)}/${c.need} câu trả lời Hỏi đáp được đánh dấu hữu ích`;
    case 'helpful_peer_reviews':
      return `Có ${Math.min(c.have, c.need)}/${c.need} góp ý chéo được đánh dấu hữu ích`;
  }
}

/** What the member reads next to a completed track; null when the button says it all. */
export function trackStatusText(track: MentorPathTrack): string | null {
  switch (track.state) {
    case 'mentor':
      return 'Bạn đang là mentor của lộ trình này.';
    case 'pending':
      return 'Đơn đăng ký đang chờ admin duyệt.';
    case 'not_eligible':
      return 'Hoàn thành các điều kiện trên để đăng ký.';
    case 'can_apply':
      return track.lastApplication?.status === 'rejected'
        ? 'Đơn trước chưa được duyệt. Bạn có thể đăng ký lại.'
        : null;
  }
}

/** The admin's note on the latest rejection, if they wrote one and the member may apply again. */
export function rejectionNote(track: MentorPathTrack): string | null {
  const last = track.lastApplication;
  if (!last || last.status !== 'rejected' || track.state === 'mentor') return null;
  return last.note;
}

/** "Mentor tập sự · Git cơ bản (hướng dẫn: Bình), SQL" for the profile label's tooltip. */
export function traineeSummary(status: MentorTraineeStatus): string {
  return status.tracks
    .map((t) => (t.guide ? `${t.title} (hướng dẫn: ${t.guide.displayName})` : t.title))
    .join(', ');
}

/** Intro copy for MentorPathCard: clarifies the conditions apply to extra tracks for existing mentors (#195). */
export function mentorPathIntro(alreadyMentor: boolean): string {
  if (alreadyMentor) {
    return 'Chỉ bạn thấy phần này. Bạn đã là mentor — các điều kiện gợi ý dưới đây áp dụng khi bạn muốn đăng ký phụ trách thêm lộ trình khác; admin của HCMUTE DSC xem đơn và quyết định.';
  }
  return 'Chỉ bạn thấy phần này. Đây là điều kiện gợi ý; admin của HCMUTE DSC xem đơn và quyết định.';
}

/** Empty-tracks prompt for MentorPathCard (#195). */
export function mentorPathEmptyText(alreadyMentor: boolean): string {
  return alreadyMentor
    ? 'Hoàn thành thêm một lộ trình nếu bạn muốn đăng ký làm mentor cho lộ trình đó.'
    : 'Hoàn thành một lộ trình để đăng ký làm mentor cho lộ trình đó.';
}
