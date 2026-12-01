import type { TrackDownloadsView } from '@hub/shared';

/**
 * Track downloads on the "Cài đặt" tab (CONTENT-SPECIFICATION §3.1, learning-hub#170): the
 * zip of a bundle, one file in the viewer, and lesson links that point into a bundle.
 * Pure functions: tested in downloads.test.ts.
 */

/** Same-origin API paths (next.config rewrites /api/*), so the session cookie goes along. */
const API = '/api/v1';

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');
const trackPart = (trackSlug: string) => encodeURIComponent(trackSlug);

/** `<track>-<bundle>.zip`, built by the API. */
export function downloadZipUrl(trackSlug: string, bundle: string): string {
  return `${API}/tracks/${trackPart(trackSlug)}/downloads/${encodeURIComponent(bundle)}.zip`;
}

/** API path of one file, for server-side calls (`apiText` adds /api/v1). */
export function downloadFilePath(trackSlug: string, bundle: string, path: string): string {
  return `/tracks/${trackPart(trackSlug)}/downloads/${encodeURIComponent(bundle)}/files/${encodePath(path)}`;
}

/** One file for the browser: shown as text, or saved with `download`. */
export function downloadFileUrl(
  trackSlug: string,
  bundle: string,
  path: string,
  options: { download?: boolean } = {},
): string {
  const url = API + downloadFilePath(trackSlug, bundle, path);
  return options.download ? `${url}?download=1` : url;
}

/** The viewer page of one file: /tracks/:slug/downloads/:bundle/<path>. */
export function downloadViewerHref(trackSlug: string, bundle: string, path: string): string {
  return `/tracks/${trackPart(trackSlug)}/downloads/${encodeURIComponent(bundle)}/${encodePath(path)}`;
}

/** `#tai-ve-setup`: the card of a bundle on the "Cài đặt" tab. */
export const bundleAnchor = (bundle: string) => `tai-ve-${bundle}`;

export function bundleHref(trackSlug: string, bundle: string): string {
  return `/tracks/${trackPart(trackSlug)}/setup#${bundleAnchor(bundle)}`;
}

/** 1536 → "1,5 KB", like the file sizes members see in their file manager. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value < 10 ? 1 : 0;
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: digits })} ${units[unit]}`;
}

/**
 * The bundle files of a track by their path in the repo, to turn relative links of a lesson
 * or a track page into hub links (`downloadHref`), so members never need the repo itself.
 */
export interface DownloadLinks {
  trackSlug: string;
  /** `tracks/sql-30-days/setup/01-schema.sql` → its bundle and path in the bundle */
  files: ReadonlyMap<string, { bundle: string; path: string }>;
  /** `tracks/sql-30-days/setup` → the first bundle with files in that folder */
  folders: ReadonlyMap<string, string>;
}

/**
 * `trackFile` is the repo path of track.yaml (the track's `source.path`); bundle paths are
 * relative to its folder.
 */
export function downloadLinks(trackFile: string, view: TrackDownloadsView): DownloadLinks {
  const trackDir = trackFile.slice(0, trackFile.lastIndexOf('/'));
  const files = new Map<string, { bundle: string; path: string }>();
  const folders = new Map<string, string>();
  for (const bundle of view.bundles) {
    for (const file of bundle.files) {
      const repoPath = `${trackDir}/${file.path}`;
      if (!files.has(repoPath)) files.set(repoPath, { bundle: bundle.slug, path: file.path });
      const parts = file.path.split('/').slice(0, -1);
      for (let i = 1; i <= parts.length; i++) {
        const folder = `${trackDir}/${parts.slice(0, i).join('/')}`;
        if (!folders.has(folder)) folders.set(folder, bundle.slug);
      }
    }
  }
  return { trackSlug: view.track.slug, files, folders };
}

/**
 * Where a link to `repoPath` (already resolved against the Markdown file) goes on the hub: a
 * bundle file → its viewer, a bundle folder → the bundle's card. Null when it is not part
 * of a bundle.
 */
export function downloadHref(repoPath: string, links: DownloadLinks): string | null {
  const file = links.files.get(repoPath);
  if (file) return downloadViewerHref(links.trackSlug, file.bundle, file.path);
  const folder = links.folders.get(repoPath);
  return folder ? bundleHref(links.trackSlug, folder) : null;
}

/** The bundle and file a viewer URL names, or null (the page answers 404). */
export function findDownloadFile(
  view: TrackDownloadsView,
  bundleSlug: string,
  path: string,
): {
  bundle: TrackDownloadsView['bundles'][number];
  file: TrackDownloadsView['bundles'][number]['files'][number];
} | null {
  const bundle = view.bundles.find((b) => b.slug === bundleSlug);
  const file = bundle?.files.find((f) => f.path === path);
  return bundle && file ? { bundle, file } : null;
}

/**
 * The `[...path]` segments of the viewer route as one path. Segments may still be
 * percent-encoded (`d%E1%BB%AF.csv`); a segment that is not valid encoding is kept as is.
 */
export function joinPathParam(segments: readonly string[]): string {
  return segments
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join('/');
}
