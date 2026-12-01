import type { QaAuthor, Role } from '@hub/shared';
import type { Prisma } from '@prisma/client';
import { isQaStaff } from './qa-rules';

/** Prisma fragments shared by the Q&A services: a post's author, login and name only. */
export const AUTHOR_SELECT = {
  select: {
    githubLogin: true,
    displayName: true,
    avatarUrl: true,
    roles: { select: { role: { select: { code: true } } } },
  },
} as const;

export type AuthorRecord = Prisma.UserGetPayload<typeof AUTHOR_SELECT>;

export function toAuthor(a: AuthorRecord): QaAuthor {
  const roles = a.roles.map((r) => r.role.code as Role);
  return {
    githubLogin: a.githubLogin,
    displayName: a.displayName,
    avatarUrl: a.avatarUrl,
    staff: isQaStaff(roles),
  };
}
