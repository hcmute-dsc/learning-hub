import { layout } from '@hub/content';
import type {
  ExerciseType,
  TrackContributor,
  TrackDocPage,
  TrackDocView,
  TrackLevel,
  TrackSummary,
} from '@hub/shared';
import type {
  ExerciseContext,
  LessonContext,
  OutlineItem,
  StoredApproach,
  StoredHint,
} from './catalog.reader';
import { storedDownloads } from './download-views';
import { lessonTerms, storedGlossary } from './glossary-views';

/**
 * Pure mappers from database rows to what the catalog returns (CONTRIBUTING rule 3:
 * rules without a database, so they can be unit-tested). The rows are typed by the
 * fields used here only; Prisma results fit them structurally.
 */

export interface Source {
  sourceRepo: string;
  commitSha: string;
  /** registry versions only (DECISIONS ADR-10): where each track was read from, by slug */
  trackSources?: unknown;
}

/**
 * Repo and commit to link to for one track of a version. A registry version
 * (`sourceRepo` = learning-hub-content) knows each track's own repo; any other version,
 * or a track missing from the map, falls back to the version's own repo and commit.
 */
export function sourceFor(version: Source, trackSlug: string): { repo: string; commitSha: string } {
  const own = (version.trackSources as Record<string, unknown> | null | undefined)?.[trackSlug];
  if (
    own &&
    typeof own === 'object' &&
    typeof (own as { repo?: unknown }).repo === 'string' &&
    typeof (own as { commitSha?: unknown }).commitSha === 'string'
  ) {
    const { repo, commitSha } = own as { repo: string; commitSha: string };
    return { repo, commitSha };
  }
  return { repo: version.sourceRepo, commitSha: version.commitSha };
}

interface TrackRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  level: string;
  language: string;
  estHours: number | null;
  tags: string[];
}

export interface TrackSummaryRow extends TrackRow {
  /** active modules only, with counts of their active lessons and exercises */
  modules: { _count: { lessons: number; exercises: number } }[];
}

export function toTrackSummary(t: TrackSummaryRow): TrackSummary {
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    summary: t.summary,
    level: t.level as TrackLevel,
    language: t.language,
    estHours: t.estHours,
    tags: t.tags,
    lessonCount: t.modules.reduce((n, m) => n + m._count.lessons, 0),
    exerciseCount: t.modules.reduce((n, m) => n + m._count.exercises, 0),
  };
}

/** The optional track pages of a track row (CONTENT-SPECIFICATION §3.1b). */
export interface TrackDocsRow {
  slug: string;
  title: string;
  setupMd: string | null;
  resourcesMd: string | null;
  /** `tracks.downloads` as stored (JSON), null when the track has none (learning-hub#170) */
  downloads: unknown;
  sourcePath: string;
  contentVersion: Source;
}

export interface TrackDetailRow extends TrackRow, TrackDocsRow {
  /** "Bạn sẽ học được gì" from track.yaml (learning-hub#167) */
  outcomes: string[];
  /** `maintainers` of track.yaml, in file order (learning-hub#337) */
  maintainers: string[];
  starterRepo: string | null;
  /** glossary.yaml as stored (JSON), null when the track has none */
  glossary: unknown;
  /** the version that last wrote this track row */
  contentVersion: Source;
  modules: {
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    lessons: {
      id: string;
      slug: string;
      title: string;
      /** front matter `summary` (learning-hub#171), null when the lesson has none */
      summary: string | null;
      estMinutes: number | null;
      /** repo-relative POSIX path, used to rewrite relative Markdown links into Hub routes (#209) */
      sourcePath?: string;
    }[];
    exercises: {
      id: string;
      slug: string;
      title: string;
      type: string;
      difficulty: string;
      /** repo-relative POSIX path, used to rewrite relative Markdown links into Hub routes (#194, #209) */
      sourcePath?: string;
    }[];
  }[];
}

/** A Hub account, as far as the track page needs it (no id, no email). */
export interface ContributorAccount {
  githubLogin: string;
  displayName: string;
  avatarUrl: string | null;
}

/**
 * "Người đóng góp" of a track (learning-hub#337): its maintainers in track.yaml order. A
 * maintainer who has signed in gets their name and avatar and links to their profile; the
 * others only show their login. GitHub logins are case-insensitive, so the match is too.
 */
export function trackContributors(
  maintainers: string[],
  accounts: ContributorAccount[],
): TrackContributor[] {
  const byLogin = new Map(accounts.map((a) => [a.githubLogin.toLowerCase(), a]));
  const seen = new Set<string>();
  const out: TrackContributor[] = [];
  for (const login of maintainers) {
    const key = login.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const account = byLogin.get(key);
    out.push({
      githubLogin: login,
      displayName: account?.displayName ?? login,
      avatarUrl: account?.avatarUrl ?? null,
      hasProfile: account !== undefined,
    });
  }
  return out;
}

/**
 * Track page data. `source` is the version members are reading now (`published`), not
 * `track.contentVersion`: that one only moves when the track row itself changes, so after a
 * publish that changed lessons only, the page showed an old commit (learning-hub#8).
 * Before the first publish there is no published version, so the track's own version is used.
 */
export function toTrackDetail(
  track: TrackDetailRow,
  published: Source | null,
  accounts: ContributorAccount[] = [],
) {
  const source = sourceFor(published ?? track.contentVersion, track.slug);
  return {
    id: track.id,
    slug: track.slug,
    title: track.title,
    summary: track.summary,
    level: track.level,
    language: track.language,
    estHours: track.estHours,
    tags: track.tags,
    outcomes: track.outcomes,
    /** "Người đóng góp" on the guest track page (learning-hub#337); signed-in views ignore it */
    maintainers: trackContributors(track.maintainers, accounts),
    starterRepo: track.starterRepo,
    /** which optional pages exist; the text itself comes from GET /tracks/:slug/docs/:page */
    docs: trackDocFlags(track),
    /** the track has a "Từ vựng" page: GET /tracks/:slug/glossary */
    hasGlossary: storedGlossary(track.glossary).length > 0,
    /** the "Cài đặt" tab offers files: GET /tracks/:slug/downloads (members only, #170) */
    hasDownloads: hasDownloads(track),
    source: { ...source, path: track.sourcePath },
    modules: track.modules.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      summary: m.summary,
      // Fields picked one by one: GET /tracks/:slug is public (learning-hub#165), so a
      // wider Prisma select must never pass a lesson or exercise body through.
      lessons: m.lessons.map(({ id, slug, title, summary, estMinutes, sourcePath }) => ({
        id,
        slug,
        title,
        summary,
        estMinutes,
        ...(sourcePath ? { sourcePath } : {}),
      })),
      exercises: m.exercises.map(({ id, slug, title, type, difficulty, sourcePath }) => ({
        id,
        slug,
        title,
        type,
        difficulty,
        ...(sourcePath ? { sourcePath } : {}),
      })),
    })),
  };
}

/**
 * Which optional pages a track has. An empty text counts as none. Downloads live on the
 * "Cài đặt" tab (learning-hub#170), so a track with downloads has that page even without
 * docs/setup.md.
 */
export function trackDocFlags(track: {
  setupMd: string | null;
  resourcesMd: string | null;
  downloads: unknown;
}): Record<TrackDocPage, boolean> {
  return {
    setup: Boolean(track.setupMd) || hasDownloads(track),
    resources: Boolean(track.resourcesMd),
  };
}

/** The track offers files on its "Cài đặt" tab (learning-hub#170). */
export const hasDownloads = (track: { downloads: unknown }) =>
  storedDownloads(track.downloads).length > 0;

/**
 * One track page ("Cài đặt" or "Tài liệu thêm"), or null when the track has none. The source
 * is the published version, like `toTrackDetail`; the path is `docs/<page>.md` next to
 * track.yaml, so relative images and the edit link resolve in the track's repo.
 */
export function toTrackDoc(
  track: TrackDocsRow,
  page: TrackDocPage,
  published: Source | null,
): TrackDocView | null {
  const downloads = page === 'setup' && hasDownloads(track);
  const bodyMd = (page === 'setup' ? track.setupMd : track.resourcesMd) || (downloads ? '' : null);
  if (bodyMd === null) return null;
  const trackDir = track.sourcePath.slice(0, track.sourcePath.lastIndexOf('/'));
  return {
    page,
    bodyMd,
    hasDownloads: downloads,
    track: { slug: track.slug, title: track.title },
    source: {
      ...sourceFor(published ?? track.contentVersion, track.slug),
      path: layout.trackDocFile(trackDir, page),
    },
  };
}

export interface OutlineRow {
  modules: {
    slug: string;
    lessons: { id: string; title: string }[];
    exercises: { id: string; title: string }[];
  }[];
}

/** Reading order: modules in order; inside a module, its lessons first, then its exercises. */
export function toOutlineItems(track: OutlineRow): OutlineItem[] {
  return track.modules.flatMap((m) => [
    ...m.lessons.map((l) => ({
      kind: 'lesson' as const,
      id: l.id,
      title: l.title,
      moduleSlug: m.slug,
    })),
    ...m.exercises.map((e) => ({
      kind: 'exercise' as const,
      id: e.id,
      title: e.title,
      moduleSlug: m.slug,
    })),
  ]);
}

interface ModuleWithTrack {
  slug: string;
  title: string;
  track: {
    id: string;
    slug: string;
    title: string;
    starterRepo: string | null;
    /** only read for lessons (their new words); exercises leave it out */
    glossary?: unknown;
  };
}

export interface LessonRow {
  id: string;
  slug: string;
  title: string;
  /** front matter `summary` (§3.3, learning-hub#171), null when the lesson has none */
  summary: string | null;
  bodyMd: string;
  estMinutes: number | null;
  /** front matter `terms:` (§3.1c) */
  terms: string[];
  sourcePath: string;
  module: ModuleWithTrack;
  /** the version that last wrote this lesson; only used before the first publish */
  contentVersion: Source;
  /** active exercises linked to this lesson, by position */
  exercises: { id: string; title: string; type: string }[];
}

/**
 * Lesson page data. Like `toTrackDetail`, `source` is the version members are reading now
 * (`published`), not `lesson.contentVersion`: that one only moves when the lesson itself
 * changes, so after the move to a registry the edit link and images of every unchanged
 * lesson still pointed at the old content repo (learning-hub#20). The published commit
 * holds the same file, because a lesson is only rewritten when a publish changes it.
 */
export function toLessonContext(lesson: LessonRow, published: Source | null = null): LessonContext {
  const { module } = lesson;
  return {
    id: lesson.id,
    slug: lesson.slug,
    title: lesson.title,
    summary: lesson.summary,
    bodyMd: lesson.bodyMd,
    estMinutes: lesson.estMinutes,
    sourcePath: lesson.sourcePath,
    track: { id: module.track.id, slug: module.track.slug, title: module.track.title },
    module: { slug: module.slug, title: module.title },
    source: sourceFor(published ?? lesson.contentVersion, module.track.slug),
    terms: lessonTerms(module.track.glossary, lesson.terms),
    exercises: lesson.exercises.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.type as ExerciseType,
    })),
  };
}

export interface ExerciseRow {
  id: string;
  slug: string;
  title: string;
  type: string;
  difficulty: string;
  statementMd: string;
  spec: unknown;
  hints: unknown;
  approaches: unknown;
  solutionMd: string | null;
  mentorNotesMd: string | null;
  requiresReview: boolean;
  capstone: boolean;
  contentVersionId: string;
  module: ModuleWithTrack;
  lesson: { id: string; title: string; status: string } | null;
  prerequisites: { requiredExercise: { id: string; title: string; status: string } }[];
}

export function toExerciseContext(exercise: ExerciseRow): ExerciseContext {
  const { module } = exercise;
  return {
    id: exercise.id,
    slug: exercise.slug,
    title: exercise.title,
    type: exercise.type as ExerciseType,
    difficulty: exercise.difficulty as ExerciseContext['difficulty'],
    statementMd: exercise.statementMd,
    spec: exercise.spec as Record<string, unknown>,
    hints: toStoredHints(exercise.hints),
    approaches: toStoredApproaches(exercise.approaches),
    solutionMd: exercise.solutionMd,
    mentorNotesMd: exercise.mentorNotesMd,
    requiresReview: exercise.requiresReview,
    capstone: exercise.capstone,
    contentVersionId: exercise.contentVersionId,
    track: {
      id: module.track.id,
      slug: module.track.slug,
      title: module.track.title,
      starterRepo: module.track.starterRepo,
    },
    module: { slug: module.slug, title: module.title },
    // An archived lesson is hidden from members, so the exercise no longer links to it.
    lesson:
      exercise.lesson && exercise.lesson.status === 'active'
        ? { id: exercise.lesson.id, title: exercise.lesson.title }
        : null,
    // An archived prerequisite no longer locks anything.
    prerequisites: exercise.prerequisites
      .map((p) => p.requiredExercise)
      .filter((r) => r.status === 'active')
      .map((r) => ({ id: r.id, title: r.title })),
  };
}

/**
 * Read `exercises.hints` (JSON written at publish). Malformed entries are dropped instead of
 * failing the whole exercise page, and the result is sorted by position.
 */
export function toStoredHints(value: unknown): StoredHint[] {
  if (!Array.isArray(value)) return [];
  const hints: StoredHint[] = [];
  for (const entry of value) {
    const { position, cost, bodyMd } = (entry ?? {}) as Partial<StoredHint>;
    if (Number.isInteger(position) && Number.isInteger(cost) && typeof bodyMd === 'string') {
      hints.push({ position: position!, cost: cost!, bodyMd });
    }
  }
  return hints.sort((a, b) => a.position - b.position);
}

/**
 * Read `exercises.approaches` (JSON written at publish). Malformed entries are dropped, as with
 * hints, so one bad row does not break the exercise page.
 */
export function toStoredApproaches(value: unknown): StoredApproach[] {
  if (!Array.isArray(value)) return [];
  const approaches: StoredApproach[] = [];
  for (const entry of value) {
    const { position, slug, title, bodyMd } = (entry ?? {}) as Partial<StoredApproach>;
    if (
      Number.isInteger(position) &&
      typeof slug === 'string' &&
      typeof title === 'string' &&
      typeof bodyMd === 'string'
    ) {
      approaches.push({ position: position!, slug, title, bodyMd });
    }
  }
  return approaches.sort((a, b) => a.position - b.position);
}

/** exerciseId → ids of its prerequisites; every asked id is present, even with none. */
export function groupPrerequisites(
  exerciseIds: string[],
  rows: { exerciseId: string; requiredExerciseId: string }[],
): Map<string, string[]> {
  const map = new Map<string, string[]>(exerciseIds.map((id) => [id, []]));
  for (const r of rows) map.get(r.exerciseId)?.push(r.requiredExerciseId);
  return map;
}
