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

/** The form's text → the request body, or the first thing to fix. */
export function buildPeerReview(
  rubric: { criterion: string }[],
  notes: string[],
  summary: string,
): { ok: true; input: PeerReviewInput } | { ok: false; error: string } {
  const text = summary.trim();
  if (!text) return { ok: false, error: 'Hãy viết nhận xét chung.' };
  if (text.length > PEER_SUMMARY_MAX) {
    return { ok: false, error: `Nhận xét chung tối đa ${PEER_SUMMARY_MAX} ký tự.` };
  }
  const lines = rubric.map((line, i) => ({ criterion: line.criterion, note: notes[i] ?? '' }));
  for (const line of lines) {
    if (line.note.trim().length > PEER_NOTE_MAX) {
      return { ok: false, error: `Góp ý cho "${line.criterion}" tối đa ${PEER_NOTE_MAX} ký tự.` };
    }
  }
  return {
    ok: true,
    input: { notes: lines.map((l) => ({ ...l, note: l.note.trim() })), summary: text },
  };
}
