import { z } from 'zod';

/**
 * "Người đóng góp" of a track (learning-hub#337): the `maintainers` of track.yaml, shown to
 * guests on the track page. Part of GET /tracks/:slug, which is public (learning-hub#165).
 */
export const trackContributorSchema = z
  .object({
    /** the GitHub login as written in track.yaml */
    githubLogin: z.string().min(1).max(39),
    /** the member's display name, or the login when they have not signed in yet */
    displayName: z.string().min(1),
    /** GitHub avatar of a member who has signed in; null otherwise (neutral circle) */
    avatarUrl: z.string().url().nullable(),
    /** true when a Hub account exists, so the name links to /u/[login] */
    hasProfile: z.boolean(),
  })
  .strict();
export type TrackContributor = z.infer<typeof trackContributorSchema>;
