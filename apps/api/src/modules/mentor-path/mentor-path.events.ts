/** Domain events of the member → mentor path (BACKEND-DESIGN §5). Audit and the bell listen. */
export const MentorPathEvents = {
  ApplicationDecided: 'mentor_path.application_decided',
} as const;

/**
 * An admin approved or rejected an application to mentor a track (learning-hub#143).
 * Logins and names are carried so audit and the bell never read `users`. The role grant
 * and the track assignment emit their own events (`role.set`, `mentor.track_assign`).
 */
export interface MentorApplicationDecidedEvent {
  actorId: string;
  applicationId: string;
  applicantId: string;
  applicantLogin: string;
  trackSlug: string;
  trackTitle: string;
  outcome: 'approved' | 'rejected';
  /** approved as "Mentor tập sự" */
  trainee: boolean;
  guide: { login: string; name: string } | null;
  /** the rejection note, for the audit log; the bell never shows it */
  note: string | null;
}
