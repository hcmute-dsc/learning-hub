#!/usr/bin/env node
/**
 * Validate a content checkout: `hub-content-validate [dir]` (default: current directory).
 * Exit code 1 when there are issues, so it can gate PRs in learning-hub-content.
 */
import { resolve } from 'node:path';
import { wantedDownloadFiles } from './downloads';
import { parseContent } from './parse';
import { listDirectory, readBlobs, readDirectory } from './read-directory';

const root = resolve(process.argv[2] ?? '.');
const files = readDirectory(root);
// `downloads:` in track.yaml may name any file of the track, not only .yaml/.md (§3.1).
const paths = listDirectory(root);
const blobs = readBlobs(root, wantedDownloadFiles(files, paths));
const { tree, issues } = parseContent(files, { assets: { paths, blobs } });

const counts = tree.tracks.reduce(
  (c, t) => {
    c.tracks += 1;
    for (const m of t.modules) {
      c.modules += 1;
      c.lessons += m.lessons.length;
      c.exercises += m.exercises.length;
    }
    return c;
  },
  { tracks: 0, modules: 0, lessons: 0, exercises: 0 },
);

if (issues.length) {
  for (const i of issues) console.error(`✗ ${i.path}: ${i.message}`);
  console.error(`\n${issues.length} problem(s) found in ${root}`);
  process.exit(1);
}
console.log(
  `✓ ${counts.tracks} tracks, ${counts.modules} modules, ${counts.lessons} lessons, ${counts.exercises} exercises — all valid`,
);
