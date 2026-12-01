import { Injectable } from '@nestjs/common';
import type { CommunitySolutions } from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CatalogReader } from '../catalog/catalog.reader';
import {
  assertCanShare,
  communityView,
  exerciseHasSolutions,
  pickCommunitySolutions,
} from './community-solutions';
import { ExerciseStateService } from './exercise-state.service';
import { canSeeSolution } from './hints';

/**
 * Rows read per exercise before keeping one per member. Members re-share rarely, so this
 * covers far more than COMMUNITY_SOLUTIONS_LIMIT members.
 */
const SHARED_ROWS_LIMIT = 500;

/** Suspended or deleted members drop off the list (their rows stay), as on /showcase. */
const VISIBLE_MEMBER = { status: 'active', deletedAt: null };

/**
 * "Lời giải cộng đồng" (learning-hub#40, column `submissions.shared_at`). A member turns
 * sharing on or off for each of their finished submissions; the exercise page lists one
 * shared solution per member to viewers who completed the exercise, and to mentors and
 * admins. The rules are the pure functions in community-solutions.ts.
 */
@Injectable()
export class CommunitySolutionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogReader,
    private readonly states: ExerciseStateService,
    private readonly clock: Clock,
  ) {}

  async list(viewer: AuthUser, exerciseId: string): Promise<CommunitySolutions> {
    const exercise = await this.catalog.exercise(exerciseId);
    if (!exerciseHasSolutions(exercise.type)) {
      return { applies: false, unlocked: false, total: 0, solutions: [] };
    }
    const [state, rows] = await Promise.all([
      this.states.stateOf(viewer.id, exercise.id),
      this.prisma.submission.findMany({
        where: { exerciseId: exercise.id, sharedAt: { not: null }, user: VISIBLE_MEMBER },
        orderBy: [{ submittedAt: 'desc' }, { attempt: 'desc' }],
        take: SHARED_ROWS_LIMIT,
        select: {
          id: true,
          userId: true,
          sourceType: true,
          sourceUrl: true,
          status: true,
          submittedAt: true,
          // PersonRef only: the email is never selected, so it cannot leak.
          user: { select: { id: true, githubLogin: true, displayName: true, avatarUrl: true } },
        },
      }),
    ]);
    const all = pickCommunitySolutions(rows, viewer.id, exercise.requiresReview);
    return communityView(all, canSeeSolution(viewer, state));
  }

  /**
   * Turns sharing of one of the viewer's submissions on or off. Someone else's submission is
   * a 404, as on GET /submissions/:id (no hint that it exists). Repeating the same choice is
   * fine and keeps the first sharing time.
   */
  async setShared(
    viewer: AuthUser,
    submissionId: string,
    shared: boolean,
  ): Promise<{ shared: boolean }> {
    const row = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      select: {
        userId: true,
        sourceType: true,
        status: true,
        sharedAt: true,
        updatedAt: true,
        exercise: { select: { requiresReview: true } },
      },
    });
    if (!row || row.userId !== viewer.id) throw DomainError.notFound('Submission');
    assertCanShare(shared, {
      sourceType: row.sourceType,
      status: row.status,
      requiresReview: row.exercise.requiresReview,
    });
    if (shared === (row.sharedAt !== null)) return { shared };
    // `updated_at` is when a passed submission completed its exercise (leaderboard, weekly
    // goal, reports), so sharing must not move it: Prisma keeps an explicit value. Matching
    // on it too means a grader that changed the row meanwhile is not overwritten.
    const { count } = await this.prisma.submission.updateMany({
      where: { id: submissionId, userId: viewer.id, updatedAt: row.updatedAt },
      data: { sharedAt: shared ? this.clock.now() : null, updatedAt: row.updatedAt },
    });
    if (count === 0) throw DomainError.conflict('Bài nộp vừa thay đổi. Tải lại trang rồi thử lại.');
    return { shared };
  }
}
