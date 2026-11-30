/**
 * Domain events of the showcase (learning-hub#140). Audit records an admin taking down
 * someone else's entry; members publishing or removing their own entry is not audited.
 */
export const ShowcaseEvents = {
  EntryRemovedByAdmin: 'showcase.entry_removed_by_admin',
} as const;

export interface ShowcaseEntryRemovedEvent {
  actorId: string;
  entryId: string;
  ownerId: string;
  /** shown on /admin/audit; the audit module never reads `users` itself */
  ownerLogin: string;
  trackSlug: string;
}
