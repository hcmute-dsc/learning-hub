/** Admin actions on the weekly club digest (learning-hub#137), written to audit_logs. */
export const ClubDigestEvents = {
  Posted: 'club_digest.posted',
  Updated: 'club_digest.updated',
} as const;

export interface ClubDigestEvent {
  actorId: string;
  /** ISO week, e.g. "2026-W47" */
  weekId: string;
  /** members named in the post */
  members: number;
  /** finishers the admin left out */
  hidden: number;
}
