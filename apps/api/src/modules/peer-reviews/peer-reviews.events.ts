/**
 * Domain events of peer review (learning-hub#142, BACKEND-DESIGN §5). The bell listens
 * to Given.
 */
export const PeerReviewEvents = {
  /** a member gave advice on another member's submission */
  Given: 'peer_review.given',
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
