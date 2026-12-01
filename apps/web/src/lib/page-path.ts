/**
 * Request header with the page being rendered (path and query), set by middleware.ts and
 * read by lib/api.ts for the sign-in redirect (learning-hub#165).
 */
export const PAGE_PATH_HEADER = 'x-hub-page-path';
