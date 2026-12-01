/**
 * What publishing a content version does, by its status (ADMIN content page):
 *
 * - `publish`: a draft goes live.
 * - `restore`: a superseded version was live before; publishing it again is a rollback.
 * - `reapply`: the version already live is written to the catalog again (learning-hub#167).
 *   Needed after an app update stores a field it ignored before (tracks.outcomes): the
 *   content did not change, so there is no new commit to sync. Members see nothing new, so
 *   it posts no Discord message and no notification.
 *
 * Rejected versions cannot be published (null).
 */
export type PublishMode = 'publish' | 'restore' | 'reapply';

export function publishMode(status: string): PublishMode | null {
  switch (status) {
    case 'draft':
      return 'publish';
    case 'superseded':
      return 'restore';
    case 'published':
      return 'reapply';
    default:
      return null;
  }
}
