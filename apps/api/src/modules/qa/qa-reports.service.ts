import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { CreateQaReportInput, DismissQaReportsInput, QaPost, QaTarget } from '@hub/shared';
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { isUniqueViolation } from '../../infrastructure/prisma/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ExerciseStateService } from '../submissions/exercise-state.service';
import { alreadyReported, assertCanReport, canSeeAnswerBody, isQaStaff } from './qa-rules';
import { QaEvents, type QaReportedEvent, type QaReportsResolvedEvent } from './qa.events';

/** The post a report is about, and the question it belongs to. */
interface ReportedPost {
  questionId: string;
  authorId: string;
  hidden: boolean;
  bodyVisible: () => Promise<boolean>;
  trackSlug: string;
}

/**
 * "Báo cáo bài viết" in Hỏi đáp (learning-hub#139, part 2): members report a question or
 * an answer; staff close the reports by hiding the post (QaService calls `closeOnHide`) or
 * by keeping it (`dismiss`). One report per member per post is the unique keys of
 * `qa_reports`, so two clicks at once make one row and a clear 409.
 */
@Injectable()
export class QaReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exerciseStates: ExerciseStateService,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  async report(
    user: AuthUser,
    post: QaPost,
    id: string,
    input: CreateQaReportInput,
  ): Promise<{ id: string }> {
    const target = await this.find(user, post, id);
    if (!target) throw DomainError.notFound(post === 'question' ? 'Question' : 'Answer');
    assertCanReport({
      post,
      hidden: target.hidden,
      isAuthor: target.authorId === user.id,
      bodyVisible: await target.bodyVisible(),
    });
    const reportId = newId();
    try {
      await this.prisma.qaReport.create({
        data: {
          id: reportId,
          reporterId: user.id,
          ...(post === 'question' ? { questionId: id } : { answerId: id }),
          reason: input.reason ?? null,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw alreadyReported();
      throw err;
    }
    const event: QaReportedEvent = {
      actorId: user.id,
      reportId,
      post,
      postId: id,
      questionId: target.questionId,
      trackSlug: target.trackSlug,
      withReason: Boolean(input.reason),
    };
    await this.events.emitAsync(QaEvents.Reported, event);
    return { id: reportId };
  }

  /** Staff keep the post: its open reports become "dismissed". */
  async dismiss(viewer: AuthUser, input: DismissQaReportsInput): Promise<void> {
    // The controller already requires the mentor role (admin passes); checked again here.
    if (!isQaStaff(viewer.roles)) throw DomainError.forbidden();
    const target = await this.find(viewer, input.post, input.id);
    if (!target) throw DomainError.notFound(input.post === 'question' ? 'Question' : 'Answer');
    const count = await this.close(viewer.id, 'dismissed', postWhere(input.post, input.id));
    // A second mentor dismissed or hid it a moment ago: tell them, do not audit twice.
    if (count === 0) throw DomainError.conflict('Báo cáo này vừa được người khác xử lý.');
    await this.resolved(viewer.id, input.post, input.id, target, 'dismissed', count);
  }

  /**
   * Hiding a post closes its open reports. Hiding a question also closes the reports on its
   * answers, since members no longer see them either.
   */
  async closeOnHide(
    actorId: string,
    post: QaPost,
    id: string,
    question: { id: string; track: { slug: string } },
  ): Promise<void> {
    const where: Prisma.QaReportWhereInput =
      post === 'question'
        ? { OR: [{ questionId: id }, { answer: { questionId: id } }] }
        : { answerId: id };
    const count = await this.close(actorId, 'hidden', where);
    if (count > 0) {
      await this.resolved(
        actorId,
        post,
        id,
        { questionId: question.id, trackSlug: question.track.slug },
        'hidden',
        count,
      );
    }
  }

  /**
   * Marks for one thread: staff get the number of open reports per post (for the
   * "Bị báo cáo" tag next to "Ẩn"); a member gets the posts they already reported.
   */
  async marks(
    viewer: AuthUser,
    staff: boolean,
    ids: { questionIds: string[]; answerIds: string[] },
  ): Promise<{ counts: Map<string, number>; mine: Set<string> }> {
    const counts = new Map<string, number>();
    const mine = new Set<string>();
    if (!ids.questionIds.length && !ids.answerIds.length) return { counts, mine };
    const rows = await this.prisma.qaReport.findMany({
      where: {
        OR: [{ questionId: { in: ids.questionIds } }, { answerId: { in: ids.answerIds } }],
        ...(staff ? { status: 'open' } : { reporterId: viewer.id }),
      },
      select: { questionId: true, answerId: true, reporterId: true },
    });
    for (const row of rows) {
      const postId = row.questionId ?? row.answerId;
      if (!postId) continue;
      if (staff) counts.set(postId, (counts.get(postId) ?? 0) + 1);
      if (row.reporterId === viewer.id) mine.add(postId);
    }
    return { counts, mine };
  }

  private async close(
    actorId: string,
    status: 'hidden' | 'dismissed',
    where: Prisma.QaReportWhereInput,
  ): Promise<number> {
    const { count } = await this.prisma.qaReport.updateMany({
      where: { ...where, status: 'open' },
      data: { status, resolvedBy: actorId, resolvedAt: this.clock.now() },
    });
    return count;
  }

  private resolved(
    actorId: string,
    post: QaPost,
    postId: string,
    target: { questionId: string; trackSlug: string },
    outcome: 'hidden' | 'dismissed',
    reports: number,
  ) {
    const event: QaReportsResolvedEvent = {
      actorId,
      post,
      postId,
      questionId: target.questionId,
      trackSlug: target.trackSlug,
      outcome,
      reports,
    };
    return this.events.emitAsync(QaEvents.ReportsResolved, event);
  }

  /** The post with what the report rules need; null when it does not exist. */
  private async find(viewer: AuthUser, post: QaPost, id: string): Promise<ReportedPost | null> {
    const track = { select: { slug: true } } as const;
    if (post === 'question') {
      const q = await this.prisma.question.findUnique({ where: { id }, include: { track } });
      if (!q) return null;
      return {
        questionId: q.id,
        authorId: q.authorId,
        hidden: q.status === 'hidden',
        bodyVisible: async () => true,
        trackSlug: q.track.slug,
      };
    }
    const a = await this.prisma.answer.findUnique({
      where: { id },
      include: { question: { include: { track } } },
    });
    if (!a) return null;
    const q = a.question;
    const kind = q.targetKind as QaTarget;
    const staff = isQaStaff(viewer.roles);
    return {
      questionId: q.id,
      authorId: a.authorId,
      hidden: a.hidden || q.status === 'hidden',
      // Spoilers (part 1): the completed check only runs when nothing else decides it.
      bodyVisible: async () => {
        const v = {
          kind,
          staff,
          isAuthor: a.authorId === viewer.id,
          isAsker: q.authorId === viewer.id,
        };
        if (canSeeAnswerBody({ ...v, completed: false })) return true;
        const state = await this.exerciseStates.stateOf(viewer.id, q.targetId);
        return canSeeAnswerBody({ ...v, completed: state === 'completed' });
      },
      trackSlug: q.track.slug,
    };
  }
}

function postWhere(post: QaPost, id: string) {
  return post === 'question' ? { questionId: id } : { answerId: id };
}
