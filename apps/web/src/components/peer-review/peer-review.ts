import {
  PEER_NOTE_MAX,
  PEER_SUMMARY_MAX,
  type PeerReviewInput,
  type PeerReviewView,
} from '@hub/shared';

/** Pure helpers for peer review (learning-hub#142), tested in peer-review.test.ts. */

/** Anchor of a submission's peer reviews on the exercise page (the bell links here). */
export const peerAnchor = (submissionId: string) => `peer-${submissionId}`;

/** Who wrote it, as the viewer may know: the author only ever sees "Một bạn cùng học". */
export function reviewerLabel(view: PeerReviewView): string {
  if (view.isMine) return 'Bạn';
  if (view.reviewer) return `${view.reviewer.displayName} (@${view.reviewer.githubLogin})`;
  return 'Một bạn cùng học';
}

/** The form's text → the request body, or the first thing to fix (with target field to focus, #261). */
export function buildPeerReview(
  rubric: { criterion: string }[],
  notes: string[],
  summary: string,
): { ok: true; input: PeerReviewInput } | { ok: false; error: string; field: 'summary' | number } {
  const text = summary.trim();
  if (!text) return { ok: false, error: 'Hãy viết nhận xét chung.', field: 'summary' };
  if (text.length > PEER_SUMMARY_MAX) {
    return {
      ok: false,
      error: `Nhận xét chung tối đa ${PEER_SUMMARY_MAX} ký tự.`,
      field: 'summary',
    };
  }
  const lines = rubric.map((line, i) => ({ criterion: line.criterion, note: notes[i] ?? '' }));
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.note.trim().length > PEER_NOTE_MAX) {
      return {
        ok: false,
        error: `Góp ý cho "${line.criterion}" tối đa ${PEER_NOTE_MAX} ký tự.`,
        field: i,
      };
    }
  }
  return {
    ok: true,
    input: { notes: lines.map((l) => ({ ...l, note: l.note.trim() })), summary: text },
  };
}

/** Confirmation copy shown after a peer review is sent (#261). */
export function peerReviewSentMessage(doneToday: number, dailyLimit: number): string {
  return `Đã gửi góp ý (${Math.min(doneToday + 1, dailyLimit)}/${dailyLimit} bài hôm nay).`;
}

export type FeedbackTone = 'good' | 'warn' | 'muted';

/**
 * Small labels next to one peer review: "Hữu ích", its report and "Đã ẩn". Staff read
 * "Bị báo cáo"; the author reads that they reported it. Hidden ones reach staff only.
 */
export function feedbackBadges(view: PeerReviewView): { label: string; tone: FeedbackTone }[] {
  const badges: { label: string; tone: FeedbackTone }[] = [];
  if (view.helpful) badges.push({ label: 'Hữu ích', tone: 'good' });
  if (view.report) {
    const label = view.report.open
      ? view.canModerate
        ? 'Bị báo cáo'
        : 'Đã báo cáo, chờ mentor xem'
      : view.canModerate
        ? 'Báo cáo đã xử lý'
        : 'Đã báo cáo';
    badges.push({ label, tone: view.report.open ? 'warn' : 'muted' });
  }
  if (view.hidden) badges.push({ label: 'Đã ẩn', tone: 'muted' });
  return badges;
}

/**
 * Why the author cannot change "Hữu ích" now, or null. A mark from an earlier day is
 * already counted on someone's profile (the API refuses to undo it, so nobody can tell
 * whose count dropped); reported advice cannot be helpful.
 */
export function helpfulLockReason(view: PeerReviewView): string | null {
  if (view.helpfulLocked) return 'Đã tính vào hồ sơ người góp ý nên không bỏ được nữa.';
  if (view.report) return 'Bạn đã báo cáo góp ý này.';
  return null;
}
