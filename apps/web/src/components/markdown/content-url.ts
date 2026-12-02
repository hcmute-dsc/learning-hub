import { canEditOnGitHub, isGithubRepo, type Role } from '@hub/shared';
import { downloadHref, type DownloadLinks } from '@/components/track/downloads';

/**
 * Lessons are Markdown files inside a Git content repo, so their relative links and
 * images point at other files of that repo. The web app has no copy of those files,
 * so we point them at GitHub at the exact published commit (CONTENT-SPECIFICATION:
 * every published version is pinned to a commit SHA).
 * Pure functions: tested in content-url.test.ts.
 */

/** Where a Markdown document comes from, as the API returns it (`source`). */
export interface ContentOrigin {
  /** "owner/repo" on GitHub, or "local:<folder>" during local development */
  repo: string;
  commitSha: string;
  /** Path of the Markdown file inside the repo, POSIX style */
  path: string;
}

const HAS_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
/** Same-origin API path (next.config rewrites /api/*), served only when CONTENT_SOURCE=local. */
const LOCAL_IMAGE_BASE = '/api/v1/local-content/';

/** True when `repo` is a real GitHub "owner/repo", not a local folder (rule in @hub/shared). */
export { isGithubRepo };

/** The "Sửa trên GitHub" link for this viewer (`canEditOnGitHub`, @hub/shared), or null (not staff, or not on GitHub). */
export function editOnGitHubUrl(
  origin: ContentOrigin,
  roles: readonly Role[] | undefined,
): string | null {
  return roles && canEditOnGitHub(roles) ? githubBlobUrl(origin) : null;
}

/** "Sửa trên GitHub" target, or null when the content is not on GitHub. */
export function githubBlobUrl(origin: ContentOrigin): string | null {
  if (!isGithubRepo(origin.repo)) return null;
  return `https://github.com/${origin.repo}/blob/${origin.commitSha}/${origin.path}`;
}

/** Map of repo-relative POSIX paths to internal Hub routes (learning-hub#194, #209). */
export type TrackContentLinks = ReadonlyMap<string, string>;

export interface TrackLinkSource {
  slug: string;
  source: { repo: string; commitSha: string; path: string };
  docs?: { setup?: boolean; resources?: boolean };
  hasGlossary?: boolean;
  modules: {
    lessons: { id: string; sourcePath?: string }[];
    exercises: { id: string; sourcePath?: string }[];
  }[];
}

function normalizeRepoPath(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

function trackDirOf(trackSourcePath: string): string {
  const clean = normalizeRepoPath(trackSourcePath);
  return clean.endsWith('/track.yaml') ? clean.slice(0, -'/track.yaml'.length) : clean;
}

/**
 * Builds the lookup table that turns relative Markdown links between lessons, exercises
 * and track docs into internal Hub routes instead of GitHub blob URLs (learning-hub#209).
 */
export function trackContentLinks(track: TrackLinkSource): TrackContentLinks {
  const map = new Map<string, string>();
  const trackDir = trackDirOf(track.source.path);
  const trackBase = `/tracks/${encodeURIComponent(track.slug)}`;
  if (trackDir) {
    map.set(`${trackDir}/track.yaml`, trackBase);
    map.set(`${trackDir}/README.md`, trackBase);
    if (track.docs?.setup) map.set(`${trackDir}/docs/setup.md`, `${trackBase}/setup`);
    if (track.docs?.resources) map.set(`${trackDir}/docs/resources.md`, `${trackBase}/resources`);
    if (track.hasGlossary) map.set(`${trackDir}/glossary.yaml`, `${trackBase}/glossary`);
  }
  for (const mod of track.modules) {
    for (const lesson of mod.lessons) {
      if (!lesson.sourcePath) continue;
      map.set(normalizeRepoPath(lesson.sourcePath), `/lessons/${encodeURIComponent(lesson.id)}`);
    }
    for (const exercise of mod.exercises) {
      if (!exercise.sourcePath) continue;
      const clean = normalizeRepoPath(exercise.sourcePath);
      const href = `/exercises/${encodeURIComponent(exercise.id)}`;
      map.set(clean, href);
      if (clean.endsWith('/exercise.yaml')) {
        const dir = clean.slice(0, -'/exercise.yaml'.length);
        map.set(`${dir}/statement.md`, href);
        map.set(dir, href);
      }
    }
  }
  return map;
}

/**
 * ContentOrigin for an exercise's `statement.md`, derived from the track outline's
 * `exercise.sourcePath` (`…/exercise.yaml` → `…/statement.md`) so relative links inside
 * exercise statements resolve cleanly (learning-hub#194).
 */
export function exerciseStatementOrigin(
  track: TrackLinkSource,
  exerciseId: string,
): ContentOrigin | null {
  for (const mod of track.modules) {
    const found = mod.exercises.find((e) => e.id === exerciseId);
    if (found?.sourcePath) {
      const clean = normalizeRepoPath(found.sourcePath);
      const path = clean.endsWith('/exercise.yaml')
        ? `${clean.slice(0, -'/exercise.yaml'.length)}/statement.md`
        : clean;
      return { repo: track.source.repo, commitSha: track.source.commitSha, path };
    }
  }
  return null;
}

/**
 * Rewrites one URL found in a Markdown document.
 * - absolute URLs, protocol-relative URLs and in-page anchors (#x) are kept;
 * - with no origin everything is kept (nothing to resolve against);
 * - a link to another lesson, exercise or track doc (`trackLinks`, learning-hub#194, #209) →
 *   the internal Hub page (preserving `#anchor` / `?query`);
 * - a link to a file or folder of the track's downloads (`downloads`, learning-hub#170) →
 *   the hub's file viewer or the bundle's card, so members never need the repo;
 * - GitHub repo: images → raw.githubusercontent.com so the browser gets the file
 *   itself; other links → github.com/blob so the reader sees the file rendered by GitHub;
 * - `local:` folder (development): images → the API's /local-content endpoint
 *   (apps/api/src/integrations/local); other links are kept, there is nothing to open.
 */
export function rewriteContentUrl(
  url: string,
  kind: 'image' | 'link',
  origin: ContentOrigin | null,
  downloads: DownloadLinks | null = null,
  trackLinks: TrackContentLinks | null = null,
): string {
  if (!origin) return url;
  if (url === '' || url.startsWith('#') || url.startsWith('//') || HAS_SCHEME.test(url)) {
    return url;
  }
  const { pathPart, suffix } = splitSuffix(url);
  const resolved = resolvePosix(origin.path, pathPart);
  if (kind === 'link' && trackLinks) {
    const internal = trackLinks.get(resolved);
    if (internal) return internal + suffix;
  }
  const hubLink = kind === 'link' && downloads ? downloadHref(resolved, downloads) : null;
  if (hubLink) return hubLink;

  const github = isGithubRepo(origin.repo);
  if (!github && !(kind === 'image' && origin.repo.startsWith('local:'))) return url;
  if (!github)
    return LOCAL_IMAGE_BASE + resolved.split('/').map(encodeURIComponent).join('/') + suffix;
  const base =
    kind === 'image'
      ? `https://raw.githubusercontent.com/${origin.repo}/${origin.commitSha}/`
      : `https://github.com/${origin.repo}/blob/${origin.commitSha}/`;
  return base + resolved + suffix;
}

/** "a/b.png?x#y" → { pathPart: "a/b.png", suffix: "?x#y" } (the suffix is kept as is). */
function splitSuffix(url: string): { pathPart: string; suffix: string } {
  let cut = url.length;
  const query = url.indexOf('?');
  const hash = url.indexOf('#');
  if (query !== -1) cut = query;
  if (hash !== -1 && hash < cut) cut = hash;
  return { pathPart: url.slice(0, cut), suffix: url.slice(cut) };
}

/**
 * Resolves `target` against the folder of `fromFile`, like GitHub does:
 * "/x" starts at the repo root, ".." never climbs above the root.
 */
export function resolvePosix(fromFile: string, target: string): string {
  const parts: string[] = [];
  if (!target.startsWith('/')) {
    const folder = fromFile.split('/').slice(0, -1);
    for (const segment of folder) {
      if (segment !== '' && segment !== '.') parts.push(segment);
    }
  }
  for (const segment of target.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join('/');
}
