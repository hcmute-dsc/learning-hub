import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const MAX_FILE_BYTES = 1024 * 1024;
const TEXT_FILE = /\.(ya?ml|md)$/i;

/**
 * Read every .yaml/.md file under `<root>/<top>` into a FileMap (paths use `/`, relative to
 * `root`). Binary assets are skipped: the parser never needs them. `top` is `tracks` for a
 * content repo and `exercises` for the checker repo (solutions, §3.8).
 */
export function readDirectory(root: string, top = 'tracks'): Map<string, string> {
  const files = new Map<string, string>();
  for (const path of listDirectory(root, top)) {
    const full = join(root, path);
    // Hidden files and folders are never content pages.
    if (path.split('/').some((part) => part.startsWith('.'))) continue;
    if (TEXT_FILE.test(path) && statSync(full).size <= MAX_FILE_BYTES) {
      files.set(path, readFileSync(full, 'utf8'));
    }
  }
  return files;
}

/**
 * Every regular file under `<root>/<top>`, relative to `root` with `/`, like the file list of
 * a GitHub commit: hidden files such as `.env.example` are included (a download may name
 * them, §3.1d), `.git` is not, and neither are symlinks (a download must never leave the
 * track).
 */
export function listDirectory(root: string, top = 'tracks'): string[] {
  const paths: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) paths.push(relative(root, full).split(sep).join('/'));
    }
  };
  walk(join(root, top));
  return paths.sort();
}

/** The bytes of `paths` (from `listDirectory`), for `downloads:` in track.yaml. */
export function readBlobs(root: string, paths: readonly string[]): Map<string, Uint8Array> {
  const blobs = new Map<string, Uint8Array>();
  for (const path of paths) blobs.set(path, readFileSync(join(root, path)));
  return blobs;
}
