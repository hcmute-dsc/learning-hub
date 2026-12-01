import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { dirOf, LAYOUT_PATTERNS } from './layout';
import { downloadBundleSchema } from './schemas';
import type { DownloadBundle, DownloadFile } from './types';

/**
 * Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): `downloads:` in track.yaml
 * lists files and folders of the track that members get from the "Cài đặt" tab, as a zip or
 * one by one, without cloning the repo. Pure functions: tested in downloads.test.ts.
 *
 * SECURITY: a path may only point inside `tracks/<slug>/`. Sources never list symlinks, so a
 * symlink is reported as a missing path.
 */

export const DOWNLOAD_LIMITS = {
  fileBytes: 1024 * 1024,
  bundleBytes: 10 * 1024 * 1024,
  bundleFiles: 200,
} as const;

/** Git placeholders: never useful to a member, so folders are bundled without them. */
const SKIPPED_FILES = new Set(['.gitkeep', '.gitignore']);
/** Mentor notes are public in the repo but only mentors get them from the API (§3.10). */
const MENTOR_ONLY_FILE = 'mentor-notes.md';

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Why a declared path is not allowed, or null. Folders end with `/`. */
export function checkDownloadPath(path: string): string | null {
  if (path.includes('\\')) return 'use / between folders, not \\';
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path)) {
    return 'must be relative to the track folder';
  }
  const parts = (path.endsWith('/') ? path.slice(0, -1) : path).split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) {
    return 'must stay inside the track folder (no "..", "." or empty parts)';
  }
  return null;
}

/**
 * The files of one bundle, relative to the track folder and sorted. A path names a file, or
 * a folder (with or without a trailing `/`) whose files are all taken. `repoPaths` is every
 * file of the repo at that commit.
 */
export function resolveDownloadPaths(
  trackDir: string,
  declared: readonly string[],
  repoPaths: readonly string[],
): { files: string[]; problems: string[] } {
  const known = new Set(repoPaths);
  const found = new Set<string>();
  const problems: string[] = [];

  for (const path of declared) {
    const problem = checkDownloadPath(path);
    if (problem) {
      problems.push(`"${path}" ${problem}`);
      continue;
    }
    const full = `${trackDir}/${path.endsWith('/') ? path.slice(0, -1) : path}`;
    const matches =
      !path.endsWith('/') && known.has(full)
        ? [full]
        : repoPaths.filter((p) => p.startsWith(`${full}/`));
    if (!matches.length) {
      problems.push(`"${path}" does not exist in ${trackDir}/ (symlinks are not read)`);
      continue;
    }
    for (const match of matches) {
      const name = baseName(match);
      if (SKIPPED_FILES.has(name)) continue;
      if (name === MENTOR_ONLY_FILE) {
        problems.push(`"${path}" includes ${MENTOR_ONLY_FILE}, which only mentors may see`);
        continue;
      }
      found.add(match.slice(trackDir.length + 1));
    }
  }

  const files = [...found].sort();
  if (!files.length && !problems.length) problems.push('has no files to download');
  if (files.length > DOWNLOAD_LIMITS.bundleFiles) {
    problems.push(`has ${files.length} files; at most ${DOWNLOAD_LIMITS.bundleFiles} per bundle`);
  }
  return { files, problems };
}

const trackDownloadsSchema = z.object({ downloads: z.array(downloadBundleSchema) });

/**
 * Repo paths of every file some track.yaml asks to download, so a source reads only those
 * bytes before parsing. Broken track files are skipped here: parseContent reports them.
 * A bundle over the file limit is not read at all.
 */
export function wantedDownloadFiles(
  files: ReadonlyMap<string, string>,
  repoPaths: readonly string[],
): string[] {
  const wanted = new Set<string>();
  for (const [path, text] of files) {
    if (!LAYOUT_PATTERNS.track.test(path)) continue;
    let raw: unknown;
    try {
      raw = parseYaml(text);
    } catch {
      continue;
    }
    const parsed = trackDownloadsSchema.safeParse(raw);
    if (!parsed.success) continue;
    const trackDir = dirOf(path);
    for (const bundle of parsed.data.downloads) {
      const { files: bundleFiles } = resolveDownloadPaths(trackDir, bundle.paths, repoPaths);
      if (bundleFiles.length > DOWNLOAD_LIMITS.bundleFiles) continue;
      for (const file of bundleFiles) wanted.add(`${trackDir}/${file}`);
    }
  }
  return [...wanted].sort();
}

/**
 * Text files are shown in the viewer and served as UTF-8 text. Anything else (a UTF-16 CSV,
 * an image) is only downloaded, byte for byte.
 */
export function isTextFile(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export const sha256Hex = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** One stored file of a bundle, from its bytes. */
export function toDownloadFile(path: string, bytes: Uint8Array): DownloadFile {
  return { path, size: bytes.length, sha256: sha256Hex(bytes), text: isTextFile(bytes), bytes };
}

/** Size problems of a bundle whose files are all read: per file, then the total. */
export function checkBundleSize(files: readonly DownloadFile[]): string[] {
  const problems: string[] = [];
  let total = 0;
  for (const file of files) {
    total += file.size;
    if (file.size > DOWNLOAD_LIMITS.fileBytes) {
      problems.push(`${file.path} is ${formatBytes(file.size)}; at most 1 MB per file`);
    }
  }
  if (total > DOWNLOAD_LIMITS.bundleBytes) {
    problems.push(`is ${formatBytes(total)} in total; at most 10 MB per bundle`);
  }
  return problems;
}

const formatBytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/**
 * What the track hash covers for its downloads: names and content hashes, not the bytes
 * (the sha256 already changes with them) nor `text` (it follows from the bytes).
 */
export function downloadsHashInput(bundles: readonly DownloadBundle[]) {
  return bundles.map((b) => ({
    slug: b.slug,
    title: b.title,
    files: b.files.map((f) => ({ path: f.path, sha256: f.sha256 })),
  }));
}
