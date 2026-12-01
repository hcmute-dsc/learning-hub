/** The columns of `peer_reviews` every reader needs (StoredPeerReview in the rules). */
export const PEER_REVIEW_SELECT = {
  id: true,
  submissionId: true,
  reviewerId: true,
  notes: true,
  summary: true,
  createdAt: true,
  helpfulAt: true,
  reportedAt: true,
  reportReason: true,
  reportClosedAt: true,
  hiddenAt: true,
} as const;
