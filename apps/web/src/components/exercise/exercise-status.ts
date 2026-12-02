import type { CompletedReview, ExerciseState, SubmissionStatus } from '@hub/shared';

/**
 * Which colored message an exercise or a submission gets, kept out of the components
 * so the rules have a unit test (exercise-status.test.ts). Color is only extra: every
 * tone is shown together with words (FRONTEND-DESIGN §9, DESIGN-SYSTEM.md).
 */

export type Tone = 'neutral' | 'info' | 'review' | 'warning' | 'success' | 'danger';

/** Border, background and text color of a box in each tone, light and dark (AA contrast). */
export const TONE_CLASS: Record<Tone, string> = {
  neutral: 'border-neutral-line bg-neutral-soft text-neutral',
  info: 'border-info-line bg-info-soft text-info',
  review: 'border-info-line bg-info-soft text-info',
  warning: 'border-warning-line bg-warning-soft text-warning',
  success: 'border-success-line bg-success-soft text-success',
  danger: 'border-danger-line bg-danger-soft text-danger',
};

export interface StatusBanner {
  tone: Tone;
  title: string;
  body: string;
}

/**
 * The banner under the exercise title. States the member can act on or wait for get one;
 * `not_started`, `attempted`, and `completed` do not (#254: completed already has the
 * header badge and one compact line inside "Làm bài").
 */
export function statusBanner(state: ExerciseState): StatusBanner | null {
  switch (state) {
    case 'locked':
      return {
        tone: 'neutral',
        title: 'Bài tập đang khóa',
        body: 'Hoàn thành các bài tập sau để mở khóa:',
      };
    case 'testing':
      return {
        tone: 'info',
        title: 'Đang chấm bài',
        body: 'Bài nộp gần nhất đang được chạy test. Tải lại trang sau ít phút để xem kết quả.',
      };
    case 'in_review':
      return {
        tone: 'review',
        title: 'Đang chờ mentor review',
        body: 'Bạn đã nộp bài. Mentor sẽ xem bài nộp gần nhất và phản hồi cho bạn.',
      };
    case 'needs_changes':
      return {
        tone: 'warning',
        title: 'Mentor yêu cầu sửa',
        body: 'Đọc nhận xét của mentor bên dưới, sửa bài rồi nộp lại đường dẫn ở phần “Làm bài”.',
      };
    default:
      return null;
  }
}

/** Post-submit guidance telling the learner who checks next, roughly how long, and where alerts go (#249). */
export function submissionNextStep(status: SubmissionStatus): string {
  if (status === 'awaiting_review') {
    return 'Mentor sẽ review trong khoảng 3 ngày. Bạn sẽ nhận thông báo ở chuông và email.';
  }
  if (status === 'submitted' || status === 'testing') {
    return 'Hệ thống đang chấm tự động. Kết quả sẽ cập nhật ngay trên trang này.';
  }
  if (status === 'passed' || status === 'approved') {
    return 'Bài nộp đã đạt. Bạn có thể chuyển sang bài tiếp theo.';
  }
  return 'Xem chi tiết trong lịch sử nộp bài bên dưới.';
}

/** Tone of one past submission in the attempt history. */
export function submissionTone(status: SubmissionStatus): Tone {
  switch (status) {
    case 'passed':
    case 'approved':
      return 'success';
    case 'failed':
    case 'errored':
      return 'danger';
    case 'changes_requested':
      return 'warning';
    case 'awaiting_review':
      return 'review';
    default:
      return 'info';
  }
}

/**
 * The mentor review the status banner talks about: the newest finished review while the
 * banner is explaining why changes were requested (`needs_changes`).
 */
export function bannerReview(
  state: ExerciseState,
  submissions: { id: string; review: CompletedReview | null }[],
): { submissionId: string; review: CompletedReview } | null {
  if (state !== 'needs_changes') return null;
  for (const s of submissions) {
    if (s.review) return { submissionId: s.id, review: s.review };
  }
  return null;
}
