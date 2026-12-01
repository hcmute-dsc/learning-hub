import type { PeerModerationAction } from '@hub/shared';

/**
 * Domain events of peer review (learning-hub#142, BACKEND-DESIGN §5). The bell listens
 * to Given; the audit log to Reported and Moderated. No advice text or report reason in
 * them: only ids.
 */
export const PeerReviewEvents = {
  /** a member gave advice on another member's submission */
  Given: 'peer_review.given',
  /** the submission's author reported the advice as inappropriate */
  Reported: 'peer_review.reported',
  /** a mentor or admin hid it, showed it again, or kept it and closed the report */
  Moderated: 'peer_review.moderated',
} as const;

export interface PeerReviewEvent {
  peerReviewId: string;
  submissionId: string;
  exerciseId: string;
  /** the member who submitted */
  memberId: string;
  /** who wrote the peer review */
  reviewerId: string;
}

export interface PeerReviewReportedEvent {
  peerReviewId: string;
  submissionId: string;
  /** the author, who reported it */
  memberId: string;
  reviewerId: string;
  /** whether a reason was given; the reason itself stays in peer_reviews */
  withReason: boolean;
}

export interface PeerReviewModeratedEvent {
  actorId: string;
  peerReviewId: string;
  submissionId: string;
  memberId: string;
  reviewerId: string;
  action: PeerModerationAction;
}
