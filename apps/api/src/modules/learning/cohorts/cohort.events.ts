/** Domain events of the đợt học (learning-hub#134). Audit listens to them. */
export const CohortEvents = {
  Created: 'cohort.created',
  Updated: 'cohort.updated',
  Deleted: 'cohort.deleted',
} as const;

/** An admin created, changed or deleted a cohort. */
export interface CohortChangedEvent {
  actorId: string;
  cohortId: string;
  code: string;
  trackSlug: string;
  title: string;
  startsOn: string;
  endsOn: string;
  milestones: number;
}
