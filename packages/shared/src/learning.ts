import { z } from 'zod';
import type { ExerciseType, SubmissionStatus, TrackLevel } from './index';
import type { CompletedReview } from './review';

/**
 * API contract for E4 (learning) and E5 (exercises & submissions).
 * The api implements these shapes and the web consumes them; change both together.
 * Every response body is `{ data: ... }` (lists: `{ data: [...] }`).
 */

// ------------------------------------------------------------------ exercise state

/**
 * What a member sees on an exercise (FRONTEND-DESIGN §4). Derived from submissions,
 * never stored. Rules live in apps/api/src/modules/submissions/exercise-state.ts.
 */
export const EXERCISE_STATES = [
  'locked', // a prerequisite exercise is not completed yet
  'not_started',
  'attempted', // tried, not passed yet (quiz below passScore, failed test)
  'testing', // submitted, waiting for automatic checks (code exercises, E6)
  'in_review', // waiting for a mentor (project exercises)
  'needs_changes', // mentor asked for changes
  'completed',
] as const;
export type ExerciseState = (typeof EXERCISE_STATES)[number];

/** Lesson progress of one member, stored in lesson_progress (DATABASE §3.11). */
export const LESSON_STATUSES = ['not_started', 'in_progress', 'completed'] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];

/** Exercise difficulty from the content repo (CONTENT-SPECIFICATION). */
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface ItemRef {
  id: string;
  title: string;
}

// ------------------------------------------------------------------ E4: enrollment & progress

/**
 * POST /api/v1/tracks/:slug/enrollments  body (optional): { cohort } → 201 new, 200 existing.
 * `cohort` is the code of an existing, not ended cohort of this track (learning-hub#134).
 */
export const enrollSchema = z
  .object({ cohort: z.string().trim().min(1).max(40).optional() })
  .strict()
  .default({});
export type EnrollInput = z.infer<typeof enrollSchema>;

/** Counts for one track and one member. */
export interface ProgressCount {
  done: number;
  total: number;
}

/**
 * The next thing to open in a track ("Tiếp tục học"): the first item not done, skipping
 * locked exercises unless only locked ones are left. null only when nothing is left to do.
 */
export interface NextItem {
  kind: 'lesson' | 'exercise';
  id: string;
  title: string;
}

/** GET /api/v1/me/enrollments → { data: TrackProgress[] } (only active/completed enrollments) */
export interface TrackProgress {
  trackId: string;
  slug: string;
  title: string;
  /** level and tags pick the track hexagon on the dashboard, as in the catalog (#317) */
  level: TrackLevel;
  tags: string[];
  status: 'active' | 'completed';
  cohort: string | null;
  enrolledAt: string;
  lessons: ProgressCount;
  exercises: ProgressCount;
  /** 0–100, (lessons.done + exercises.done) / (lessons.total + exercises.total) */
  percent: number;
  next: NextItem | null;
  /** the track has a "Cài đặt" page (docs/setup.md): the dashboard points new members to it */
  hasSetup: boolean;
}

/**
 * GET /api/v1/tracks/:slug/progress → { data: TrackItemsProgress }
 * Status of every lesson and exercise in the track for the signed-in member
 * (works when not enrolled: then `enrolled` is false and lessons are `not_started`).
 */
export interface TrackItemsProgress {
  enrolled: boolean;
  /** true when the track has items and every one is completed, or the enrollment is stored as completed */
  completed: boolean;
  lessons: Record<string, LessonStatus>;
  exercises: Record<string, ExerciseState>;
  /** "Tiếp tục" target, same rule as TrackProgress.next */
  next: NextItem | null;
}

// ------------------------------------------------------------------ E4: track pages

/** Optional track-level pages (CONTENT-SPECIFICATION §3.1b): `docs/<page>.md` of the track. */
export const TRACK_DOC_PAGES = ['setup', 'resources'] as const;
export type TrackDocPage = (typeof TRACK_DOC_PAGES)[number];

/** GET /api/v1/tracks/:slug/docs/:page → { data: TrackDocView } (404 when the track has none) */
export interface TrackDocView {
  page: TrackDocPage;
  /** Markdown from the content repo. The web MUST sanitize when rendering (SECURITY §3). */
  bodyMd: string;
  /**
   * "Cài đặt" only: the track offers files to download (learning-hub#170), listed by
   * GET /tracks/:slug/downloads. `bodyMd` is empty when the track has downloads but no setup.md.
   */
  hasDownloads: boolean;
  track: { slug: string; title: string };
  /** Source for "Sửa trên GitHub" links and relative images */
  source: { repo: string; commitSha: string; path: string };
}

// ------------------------------------------------------------------ E4: track downloads

/**
 * Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): files of the track, such as
 * `docker-compose.yml` and `setup/`, that members get on the "Cài đặt" tab instead of cloning
 * the content repo. Signed-in members only (SECURITY §2).
 */
export interface TrackDownloadFile {
  /** relative to the track folder, e.g. `setup/01-schema.sql` */
  path: string;
  size: number;
  /** UTF-8 text: shown in the viewer with a Copy button. Other files are only downloaded. */
  text: boolean;
}

export interface TrackDownloadBundle {
  slug: string;
  title: string;
  /** sum of the file sizes, in bytes */
  size: number;
  files: TrackDownloadFile[];
}

/** GET /api/v1/tracks/:slug/downloads → { data: TrackDownloadsView } */
export interface TrackDownloadsView {
  track: { slug: string; title: string };
  /** empty when the track has no `downloads:` */
  bundles: TrackDownloadBundle[];
}

const kebab = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** `:bundle` of the download routes: the bundle's slug from track.yaml */
export const downloadBundleSlugSchema = z.string().max(80).regex(kebab);
/** `:archive` of GET /tracks/:slug/downloads/:archive: `<bundle>.zip` */
export const downloadArchiveSchema = z
  .string()
  .max(84)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*\.zip$/);
/** GET …/files/*path?download=1 answers with Content-Disposition: attachment */
export const downloadFileQuerySchema = z.object({ download: z.literal('1').optional() });
export type DownloadFileQuery = z.infer<typeof downloadFileQuerySchema>;

// ------------------------------------------------------------------ E4: glossary

/**
 * One English word of a track's `glossary.yaml` (CONTENT-SPECIFICATION §3.1c, learning-hub#106):
 * its full form and literal Vietnamese meaning, so `init` reads as "initialize, khởi tạo".
 */
export interface GlossaryTerm {
  term: string;
  /** `#anchor` of the term on the "Từ vựng" page */
  anchor: string;
  /** full form when the term is short for something: init → initialize */
  expansion: string | null;
  /** literal Vietnamese meaning of the word */
  literal: string | null;
  /** what it means in this track */
  meaning: string;
  /** a command or line that uses it */
  example: string | null;
}

/** GET /api/v1/tracks/:slug/glossary → { data: TrackGlossaryView } (404 when the track has none) */
export interface TrackGlossaryView {
  track: { slug: string; title: string };
  /** in file order; the web sorts and groups them */
  terms: (GlossaryTerm & {
    /** related terms (`see:`) */
    see: { term: string; anchor: string }[];
    /** active lessons whose `terms:` list this term, in reading order ("Học ở bài …") */
    lessons: ItemRef[];
  })[];
  /** Source of glossary.yaml, for "Sửa trên GitHub" */
  source: { repo: string; commitSha: string; path: string };
}

// ------------------------------------------------------------------ E4: lessons

/** GET /api/v1/lessons/:id → { data: LessonView } */
export interface LessonView {
  id: string;
  slug: string;
  title: string;
  /**
   * Front matter `summary` (CONTENT-SPECIFICATION §3.3, learning-hub#171): one paragraph with
   * inline Markdown (`[text](/path)` links and `code`), at most 400 characters. Null when the
   * lesson has none.
   */
  summary: string | null;
  /** Markdown from the content repo. The web MUST sanitize when rendering (SECURITY §3). */
  bodyMd: string;
  estMinutes: number | null;
  track: { slug: string; title: string };
  module: { slug: string; title: string };
  /** Reading order inside the track: lessons then exercises of each module, by position */
  previous: NextItem | null;
  next: NextItem | null;
  progress: LessonStatus;
  /** Exercises whose `lesson:` is this lesson */
  exercises: (ItemRef & { type: ExerciseType; state: ExerciseState })[];
  /**
   * Words this lesson introduces (`terms:`), in front matter order, from the track glossary:
   * the "Từ mới trong bài" box and the notes on their first use. Empty when none.
   */
  terms: GlossaryTerm[];
  /** Source for "Sửa trên GitHub" links */
  source: { repo: string; commitSha: string; path: string };
}

/** PUT /api/v1/lessons/:id/progress  body → { data: { status } } (auto-enrolls in the track) */
export const lessonProgressSchema = z
  .object({ status: z.enum(['in_progress', 'completed']) })
  .strict();
export type LessonProgressInput = z.infer<typeof lessonProgressSchema>;

// ------------------------------------------------------------------ E5: exercises

/** Quiz question as sent to members: NEVER includes the answer. */
export type QuizQuestionView =
  | { id: string; type: 'single' | 'multiple'; prompt: string; options: string[] }
  | { id: string; type: 'short_text'; prompt: string };

/** An opened hint. POST /api/v1/exercises/:id/hints/:position → { data: HintView } */
export interface HintView {
  /** 1-based, the NN of hints/NN.md */
  position: number;
  /** Markdown from the content repo. The web MUST sanitize when rendering (SECURITY §3). */
  bodyMd: string;
}

/** Progressive hints (PRD F11, CONTENT-SPECIFICATION §3.7): only opened hints carry their text. */
export interface ExerciseHints {
  total: number;
  opened: HintView[];
  /** The hint to open next; null when every hint is open or there are none. */
  next: {
    position: number;
    /** attempts needed before it can be opened (soft: opening never lowers a score) */
    cost: number;
    /** false while the exercise is locked or the member has fewer attempts than `cost` */
    ready: boolean;
  } | null;
}

/** One "Đào sâu" approach: a solution a mentor wrote, with why and when to use it (learning-hub#324). */
export interface ApproachView {
  /** 1-based, the order in exercise.yaml */
  position: number;
  slug: string;
  title: string;
  /** Markdown from the content repo. The web MUST sanitize when rendering (SECURITY §3). */
  bodyMd: string;
}

/**
 * The "Đào sâu" tab (learning-hub#324). `items` stays empty until `unlocked`, so the titles and
 * text are not sent before the member has submitted; `count` lets the tab show it exists.
 */
export interface ExerciseApproaches {
  unlocked: boolean;
  count: number;
  items: ApproachView[];
}

/** GET /api/v1/exercises/:id → { data: ExerciseView } */
export interface ExerciseView {
  id: string;
  slug: string;
  title: string;
  type: ExerciseType;
  difficulty: Difficulty;
  statementMd: string;
  requiresReview: boolean;
  /** the track's capstone project: once approved, the member may publish it on /showcase */
  capstone: boolean;
  state: ExerciseState;
  /** Prerequisite exercises not completed yet (empty unless state = locked) */
  lockedBy: ItemRef[];
  track: { slug: string; title: string };
  module: { slug: string; title: string };
  lesson: ItemRef | null;
  /** Reading order inside the track, as in LessonView (learning-hub#182) */
  previous: NextItem | null;
  next: NextItem | null;
  attempts: number;
  hints: ExerciseHints;
  /**
   * Reference solution (§3.8). null when the exercise has none. `bodyMd` stays null until the
   * member completed the exercise (mentors and admins always see it).
   */
  solution: { unlocked: boolean; bodyMd: string | null } | null;
  /** "Đào sâu" approaches; null when the exercise has none (learning-hub#324) */
  approaches: ExerciseApproaches | null;
  /** Exactly one of these is set, matching `type` */
  quiz?: {
    passScore: number;
    questions: QuizQuestionView[];
    /**
     * Present only when `state === 'completed'`: the member's passing answers and graded
     * feedback so explanations remain readable after reloading the page (learning-hub#207).
     */
    review?: {
      answers: QuizAttemptInput['answers'];
      result: QuizResult;
    };
  };
  selfCheck?: { checklist: string[] };
  project?: {
    deliverable: 'github_repo_or_pr' | 'link';
    rubric: { criterion: string; weight: number }[];
  };
  code?: {
    starterRepo: string | null;
    starterPath: string;
    submitKind: 'github_pr' | 'github_commit';
  };
}

/** POST /api/v1/exercises/:id/quiz-attempts  answers by question id */
export const quizAttemptSchema = z
  .object({
    answers: z.record(
      z.string().min(1).max(50),
      z.union([
        z.number().int().min(0),
        z.array(z.number().int().min(0)).max(50),
        z.string().max(500),
      ]),
    ),
  })
  .strict();
export type QuizAttemptInput = z.infer<typeof quizAttemptSchema>;

/** → { data: QuizResult } — answers are revealed only after an attempt */
export interface QuizResult {
  submissionId: string;
  attempt: number;
  score: number; // 0–1
  passed: boolean;
  questions: {
    id: string;
    correct: boolean;
    correctAnswer: number | number[] | string[];
    explanation: string | null;
  }[];
}

/**
 * POST /api/v1/exercises/:id/self-check  body: { confirmed: true } → completed.
 * Honour-based (USER-FLOWS): the API never sees the checklist, the web only uses it as a reminder.
 */
export const selfCheckSchema = z.object({ confirmed: z.literal(true) }).strict();
export type SelfCheckInput = z.infer<typeof selfCheckSchema>;

/**
 * POST /api/v1/exercises/:id/submissions  (code + project) — header `Idempotency-Key` (UUID) required.
 * code: a GitHub PR or commit URL in the member's own public repo; project: also any https link
 * when deliverable = link. → 202 { data: SubmissionView } (a retry with the same key → 200, same body)
 */
export const linkSubmissionSchema = z
  .object({
    url: z.string().trim().url().max(500),
    note: z.string().trim().max(2000).optional(),
  })
  .strict();
export type LinkSubmissionInput = z.infer<typeof linkSubmissionSchema>;

/** GET /api/v1/submissions/:id, GET /api/v1/me/submissions?exerciseId= → SubmissionView(s) */
export interface SubmissionView {
  id: string;
  exerciseId: string;
  exerciseTitle: string;
  attempt: number;
  sourceType: 'github_pr' | 'github_commit' | 'quiz_answers' | 'self_check' | 'link';
  sourceUrl: string | null;
  note: string | null;
  status: SubmissionStatus;
  /** quiz only */
  score: number | null;
  submittedAt: string;
  /** the mentor's finished review (project exercises); never an in-progress draft */
  review: CompletedReview | null;
  /** shared under "Lời giải cộng đồng" (learning-hub#40); off by default */
  shared: boolean;
  /** this submission may be shared: a PR, commit or link that completed the exercise */
  canShare: boolean;
}
