import type { Roadmap } from './roadmap';

export interface ContentIssue {
  /** File path relative to the content repo root */
  path: string;
  message: string;
}

export interface LessonNode {
  uid: string;
  slug: string;
  title: string;
  /** front matter `summary` (§3.3, learning-hub#171): one paragraph of inline Markdown, or null */
  summary: string | null;
  bodyMd: string;
  estMinutes: number | null;
  objectives: string[];
  /** logical refs: <track>/<module>/<slug> (lesson or exercise) */
  prerequisites: string[];
  /** glossary terms this lesson introduces, as written in its front matter (§3.1c) */
  terms: string[];
  position: number;
  sourcePath: string;
  hash: string;
}

/** One entry of a track's `glossary.yaml` (§3.1c, learning-hub#106). */
export interface GlossaryEntry {
  term: string;
  /** `#anchor` on the "Từ vựng" page; also the key `see:` and `terms:` are matched by */
  anchor: string;
  expansion: string | null;
  literal: string | null;
  meaning: string;
  example: string | null;
  /** related terms, as written in the file */
  see: string[];
}

/** One `hints/NN.md` file: opened one by one by members (CONTENT-SPECIFICATION §3.7). */
export interface HintNode {
  /** 1-based, from the file name `NN.md` */
  position: number;
  /** attempts needed before it can be opened (soft, never lowers a score) */
  cost: number;
  bodyMd: string;
}

/** One file of a download bundle (§3.1, learning-hub#170). */
export interface DownloadFile {
  /** relative to the track folder, e.g. `setup/01-schema.sql` */
  path: string;
  size: number;
  sha256: string;
  /** valid UTF-8 without NUL bytes: shown in the viewer. Others are only downloaded. */
  text: boolean;
  bytes: Uint8Array;
}

/** One entry of `downloads:` in track.yaml, with its files read. */
export interface DownloadBundle {
  slug: string;
  title: string;
  files: DownloadFile[];
}

/** One "Đào sâu" approach: `approaches/<slug>.md`, in the order listed in exercise.yaml. */
export interface ApproachNode {
  /** 1-based position in exercise.yaml */
  position: number;
  slug: string;
  title: string;
  bodyMd: string;
}

export interface ExerciseNode {
  uid: string;
  slug: string;
  title: string;
  type: 'code' | 'quiz' | 'self_check' | 'project';
  difficulty: 'easy' | 'medium' | 'hard';
  lessonSlug: string | null;
  statementMd: string;
  /** validated, type-specific spec (quiz answers live here: never send to members) */
  spec: Record<string, unknown>;
  requiresReview: boolean;
  /** the track's capstone project (§3.4, learning-hub#140): at most one per track */
  capstone: boolean;
  /** logical refs to exercises: <track>/<module>/<slug> */
  prerequisites: string[];
  tags: string[];
  /** `hints/NN.md`, by position; empty when the exercise has none */
  hints: HintNode[];
  /**
   * Reference solution from the PRIVATE checker repo (§3.8), never from the public content
   * repo. Null when there is none. Members only get it once they complete the exercise.
   */
  solutionMd: string | null;
  /**
   * `mentor-notes.md` (§3.10): what to look at when reviewing, common mistakes. Null when the
   * exercise has none. Only mentors and admins get it from the API; the repo itself is public.
   */
  mentorNotesMd: string | null;
  /** "Đào sâu" approaches (learning-hub#324); empty when the exercise has none */
  approaches: ApproachNode[];
  position: number;
  sourcePath: string;
  hash: string;
}

export interface ModuleNode {
  uid: string;
  slug: string;
  title: string;
  summary: string | null;
  position: number;
  sourcePath: string;
  hash: string;
  lessons: LessonNode[];
  exercises: ExerciseNode[];
}

export interface TrackNode {
  uid: string;
  slug: string;
  title: string;
  summary: string;
  language: 'vi' | 'en';
  level: 'beginner' | 'intermediate' | 'advanced';
  estHours: number | null;
  tags: string[];
  position: number;
  status: 'active' | 'archived';
  outcomes: string[];
  maintainers: string[];
  license: string;
  /** owner/repo of the track's starter template, when it has `code` exercises */
  starterRepo: string | null;
  /** `prerequisites:` of track.yaml: slugs of tracks to learn first (a roadmap edge, §3.11) */
  prerequisites: string[];
  /** `docs/setup.md`: install the tools, check your work locally (§3.1b). Null when absent. */
  setupMd: string | null;
  /** `docs/resources.md`: extra reading for the whole track (§3.1b). Null when absent. */
  resourcesMd: string | null;
  /** `glossary.yaml`, in file order (§3.1c). Null when the track has none. */
  glossary: GlossaryEntry[] | null;
  /** `downloads:` of track.yaml with the files read (§3.1). Null when the track has none. */
  downloads: DownloadBundle[] | null;
  sourcePath: string;
  hash: string;
  modules: ModuleNode[];
}

export interface ContentTree {
  tracks: TrackNode[];
  /**
   * The learning map from `roadmap.yaml` and the tracks (§3.11, learning-hub#187). Always set
   * by parseContent (null only when it has issues); left out by hand-built trees in tests.
   */
  roadmap?: Roadmap | null;
}

export interface ParseResult {
  /** Parsed items. When `issues` is non-empty the tree may be partial: do not publish it. */
  tree: ContentTree;
  issues: ContentIssue[];
}
