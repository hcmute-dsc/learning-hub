import type { PeerModerationAction } from '@hub/shared';
import { DomainError } from '../../common/errors';
import {
  isHelpfulLocked,
  isReportOpen,
  seesReviewer,
  type StoredPeerReview,
  type Viewer,
} from './peer-review-rules';

/**
 * Pure rules for what happens to a peer review after it is given (learning-hub#142, part
 * 2), tested in peer-feedback-rules.spec.ts. The author may mark it "Hữu ích" or report it;
 * mentors and admins hide it, show it again, or keep it and close the report.
 *
 * Every change returns the columns to write; the service writes them only if the row
 * still holds what was read, so two clicks at once change it once.
 */

type Feedback = Pick<StoredPeerReview, 'helpfulAt' | 'reportedAt' | 'reportClosedAt' | 'hiddenAt'>;

/** Only the submission's author reacts; a hidden one is gone for them (404). */
export function assertAuthor(viewer: Viewer, authorId: string, row: Feedback): void {
  if (viewer.id !== authorId) {
    throw DomainError.forbidden('Chỉ bạn nộp bài mới đánh giá hoặc báo cáo góp ý này được.');
  }
  if (row.hiddenAt) throw DomainError.notFound('Peer review');
}

/**
 * "Hữu ích" on or off: the new `helpfulAt`, or `undefined` when nothing changes (sending
 * the same value twice is fine). 409 when the author reported it, or when undoing a mark
 * that is already counted (isHelpfulLocked).
 */
export function helpfulChange(
  row: Feedback,
  helpful: boolean,
  now: Date,
): { helpfulAt: Date | null } | undefined {
  if (helpful === (row.helpfulAt !== null)) return undefined;
  if (helpful) {
    if (row.reportedAt) {
      throw DomainError.conflict('Bạn đã báo cáo góp ý này nên không đánh dấu hữu ích được.');
    }
    return { helpfulAt: now };
  }
  if (isHelpfulLocked(row.helpfulAt, now)) {
    throw DomainError.conflict('Chỉ bỏ đánh dấu hữu ích được trong ngày đã đánh dấu.');
  }
  return { helpfulAt: null };
}

/**
 * The author reports it once. Not while it is marked helpful: the two contradict each
 * other, and a counted mark that later disappears with the hidden advice would show the
 * author whose profile count dropped.
 */
export function reportChange(
  row: Feedback,
  reason: string | undefined,
  now: Date,
): { reportedAt: Date; reportReason: string | null } {
  if (row.reportedAt) throw DomainError.conflict('Bạn đã báo cáo góp ý này rồi.');
  if (row.helpfulAt) {
    throw DomainError.conflict(
      'Bạn đã đánh dấu góp ý này hữu ích. Bỏ đánh dấu trước rồi mới báo cáo được.',
    );
  }
  return { reportedAt: now, reportReason: reason?.trim() || null };
}

/** Mentors and admins moderate, but not on their own submission (they are its author). */
export function assertCanModerate(viewer: Viewer, authorId: string): void {
  if (!seesReviewer(viewer, authorId)) {
    throw DomainError.forbidden('Bạn không xử lý được góp ý chéo của bài này.');
  }
}

/**
 * hide: gone for the author, still shown to staff; closes an open report.
 * unhide: back for the author; a closed report stays closed.
 * dismiss: keep it as it is and close the open report.
 * 409 when the action no longer fits (someone else just did it).
 */
export function moderationChange(
  row: Feedback,
  action: PeerModerationAction,
  now: Date,
): { hiddenAt?: Date | null; reportClosedAt?: Date } {
  const stale = () =>
    DomainError.conflict('Góp ý này vừa được người khác xử lý. Hãy tải lại trang.');
  switch (action) {
    case 'hide':
      if (row.hiddenAt) throw stale();
      return isReportOpen(row) ? { hiddenAt: now, reportClosedAt: now } : { hiddenAt: now };
    case 'unhide':
      if (!row.hiddenAt) throw stale();
      return { hiddenAt: null };
    case 'dismiss':
      if (!isReportOpen(row)) throw stale();
      return { reportClosedAt: now };
  }
}
