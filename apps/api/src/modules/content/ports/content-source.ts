import { wantedDownloadFiles, type DownloadAssets } from '@hub/content';

/**
 * Port owned by the content module (CONTENT-SPECIFICATION §8). The app never depends
 * on GitHub's layout directly; adapters implement this interface.
 */
export interface ContentSource {
  /** Stable identifier stored in content_versions.source_repo */
  readonly sourceRepo: string;
  /** Commit the configured branch (or folder) currently points to */
  getHead(): Promise<{ sha: string }>;
  /** All file paths (relative, forward slashes) at that commit */
  listFiles(sha: string): Promise<string[]>;
  /** UTF-8 content of one file at that commit */
  readFile(sha: string, path: string): Promise<string>;
  /**
   * Exact bytes of one file at that commit: the files of a track's `downloads:` bundles
   * (CONTENT-SPECIFICATION §3.1, learning-hub#170), which may be binary (a UTF-16 CSV).
   */
  readBytes(sha: string, path: string): Promise<Uint8Array>;
  /**
   * Only for a registry (DECISIONS ADR-10): the repo and commit each track was read from
   * at that registry commit, keyed by track slug. Stored on the version so pages link to
   * the track's own repo instead of the registry.
   */
  trackSources?(sha: string): Promise<TrackSources>;
}

export interface TrackSource {
  repo: string;
  commitSha: string;
}

export type TrackSources = Record<string, TrackSource>;

/** Read `content_versions.track_sources` (JSON): keep only well-formed entries, else null. */
export function toTrackSources(value: unknown): TrackSources | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const sources: TrackSources = {};
  for (const [slug, entry] of Object.entries(value)) {
    const { repo, commitSha } = (entry ?? {}) as Partial<TrackSource>;
    if (typeof repo === 'string' && typeof commitSha === 'string') {
      sources[slug] = { repo, commitSha };
    }
  }
  return Object.keys(sources).length ? sources : null;
}

export const CONTENT_SOURCE = Symbol('CONTENT_SOURCE');

const PARSED_FILE = /^tracks\/.+\.(ya?ml|md)$/;

/** Files read at the same time, so a sync does not open hundreds of requests at once. */
const PARALLEL_READS = 8;

async function readAll<T>(
  paths: readonly string[],
  read: (path: string) => Promise<T>,
): Promise<Map<string, T>> {
  const result = new Map<string, T>();
  const queue = [...paths];
  const worker = async () => {
    for (let p = queue.shift(); p !== undefined; p = queue.shift()) {
      result.set(p, await read(p));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_READS }, worker));
  return result;
}

/**
 * Read only what the parser needs, a few files at a time: yaml + md under tracks/ by
 * default, or the files `wanted` matches (solutions in the checker repo).
 */
export async function loadFileMap(
  source: Pick<ContentSource, 'listFiles' | 'readFile'>,
  sha: string,
  wanted: RegExp = PARSED_FILE,
  /** the commit's file list, when the caller already has it */
  allPaths?: readonly string[],
): Promise<Map<string, string>> {
  const paths = (allPaths ?? (await source.listFiles(sha))).filter((p) => wanted.test(p)).sort();
  return readAll(paths, (p) => source.readFile(sha, p));
}

/**
 * Bytes of the files `downloads:` bundles name (`wantedDownloadFiles` in @hub/content), and
 * the repo's file list to resolve them against. Only those files are read, not the repo.
 */
export async function loadDownloadAssets(
  source: Pick<ContentSource, 'readBytes'>,
  sha: string,
  files: ReadonlyMap<string, string>,
  allPaths: readonly string[],
): Promise<DownloadAssets> {
  const wanted = wantedDownloadFiles(files, allPaths);
  return { paths: allPaths, blobs: await readAll(wanted, (p) => source.readBytes(sha, p)) };
}
