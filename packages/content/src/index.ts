/**
 * @hub/content — parse and validate a learning-hub-content repo.
 *
 * Files:
 *   layout.ts         where each file lives (the only place that knows the folders)
 *   schemas.ts        what each file may contain (Zod)
 *   parse.ts          files → tree, one function per file type
 *   checks.ts         rules that need the whole tree (orphans, duplicates, references, cycles)
 *   markdown.ts       front matter + size/HTML rules for .md files
 *   hash.ts           stable content hash, used to skip unchanged items on publish
 *   downloads.ts      `downloads:` of track.yaml: path rules, limits, which bytes to read
 *   read-directory.ts read a local checkout into a FileMap
 *   registry.ts       `tracks.yaml`: which repo and commit each track is published from
 *   roadmap.ts        `roadmap.yaml`: the learning map across tracks (§3.11)
 *   cli.ts            `hub-content-validate [dir]`
 */
export * from './types';
export * from './schemas';
export { parseContent } from './parse';
export type { DownloadAssets, FileMap, ParseOptions } from './parse';
export {
  checkDownloadPath,
  DOWNLOAD_LIMITS,
  isTextFile,
  resolveDownloadPaths,
  wantedDownloadFiles,
} from './downloads';
export { exerciseIndex } from './checks';
export { findBrokenLinks, githubSlug, headingAnchors } from './links';
export { glossaryAnchor, layout, LAYOUT_PATTERNS, TRACK_DOC_PAGES } from './layout';
export type { TrackDocPage } from './layout';
export { contentHash } from './hash';
export { MAX_MARKDOWN_BYTES, splitFrontMatter } from './markdown';
export { listDirectory, readBlobs, readDirectory } from './read-directory';
export { parseRegistry, REGISTRY_FILE, trackSlugOf } from './registry';
export type { RegistryEntry, RegistryResult } from './registry';
export {
  assignRows,
  buildRoadmap,
  findCycle,
  OTHER_LANE,
  ROADMAP_EDGE_KINDS,
  ROADMAP_FILE,
  roadmapFileSchema,
} from './roadmap';
export type {
  Roadmap,
  RoadmapEdge,
  RoadmapEdgeKind,
  RoadmapLane,
  RoadmapNode,
  RoadmapResult,
} from './roadmap';
