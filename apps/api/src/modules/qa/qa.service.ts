import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  AnswerView,
  CreateAnswerInput,
  CreateQuestionInput,
  QaTarget,
  QaTargetInput,
  QaThread,
  QuestionStatus,
  QuestionView,
  UpdateAnswerInput,
  UpdateQuestionInput,
} from '@hub/shared';
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CatalogReader } from '../catalog/catalog.reader';
import { ExerciseStateService } from '../submissions/exercise-state.service';
import {
  assertNotHidden,
  assertResolveChange,
  assertUnderDailyLimit,
  canResolve,
  canSeeAnswerBody,
  dailyLimitSince,
  isQaStaff,
  isVisible,
  notifiesAsker,
  orderQuestions,
  questionLink,
  statusAfterHide,
} from './qa-rules';
import { AUTHOR_SELECT, toAuthor } from './qa-queries';
import { QaReportsService } from './qa-reports.service';
import { QaEvents, type QaAnswerPostedEvent, type QaModeratedEvent } from './qa.events';

/** Questions shown under one lesson or exercise; enough for a club, keeps the page light. */
const LIST_LIMIT = 100;

const staleChange = () => DomainError.conflict('Bài vừa được người khác đổi. Tải lại trang.');

/**
 * "Hỏi đáp" (learning-hub#139): members ask and answer under lessons and exercises; the
 * asker or staff mark a question resolved and an answer helpful; mentors and admins hide
 * posts. Spoiler rule (qa-rules.ts `canSeeAnswerBody`) is applied here, on the API, so an
 * answer's text never reaches a browser that should not show it.
 */
@Injectable()
export class QaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogReader,
    private readonly exerciseStates: ExerciseStateService,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
    private readonly reports: QaReportsService,
  ) {}

  async list(viewer: AuthUser, target: QaTargetInput): Promise<QaThread> {
    await this.resolve(target);
    const staff = isQaStaff(viewer.roles);
    const completed =
      target.kind === 'exercise' &&
      !staff &&
      (await this.exerciseStates.stateOf(viewer.id, target.id)) === 'completed';
    const rows = await this.prisma.question.findMany({
      where: {
        targetKind: target.kind,
        targetId: target.id,
        ...(staff ? {} : { status: { not: 'hidden' } }),
      },
      include: {
        author: AUTHOR_SELECT,
        answers: {
          where: staff ? {} : { hidden: false },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          include: { author: AUTHOR_SELECT },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LIST_LIMIT,
    });
    const marks = await this.reports.marks(viewer, staff, {
      questionIds: rows.map((q) => q.id),
      answerIds: rows.flatMap((q) => q.answers.map((a) => a.id)),
    });

    const views = rows.map((q) => {
      const isAsker = q.authorId === viewer.id;
      const answers: AnswerView[] = q.answers.map((a) => {
        const isAuthor = a.authorId === viewer.id;
        const visible = canSeeAnswerBody({
          kind: target.kind,
          staff,
          completed,
          isAuthor,
          isAsker,
        });
        return {
          id: a.id,
          author: toAuthor(a.author),
          body: visible ? a.body : null,
          helpful: a.helpful,
          hidden: a.hidden,
          mine: isAuthor,
          reportCount: marks.counts.get(a.id) ?? 0,
          reportedByMe: marks.mine.has(a.id),
          createdAt: a.createdAt.toISOString(),
        };
      });
      const view: QuestionView = {
        id: q.id,
        author: toAuthor(q.author),
        title: q.title,
        body: q.body,
        status: q.status as QuestionStatus,
        mine: isAsker,
        canResolve: canResolve({ staff, isAsker }),
        reportCount: marks.counts.get(q.id) ?? 0,
        reportedByMe: marks.mine.has(q.id),
        answers,
        createdAt: q.createdAt.toISOString(),
      };
      return { view, status: view.status, answerCount: answers.length, createdAt: q.createdAt };
    });
    const ordered = orderQuestions(views.map((v) => ({ ...v, id: v.view.id })));
    return {
      questions: ordered.map((v) => v.view),
      canModerate: staff,
      spoilerHidden: target.kind === 'exercise' && !staff && !completed,
    };
  }

  async ask(user: AuthUser, input: CreateQuestionInput): Promise<{ id: string }> {
    const target = await this.resolve(input.target);
    const id = newId();
    await this.underDailyLimit(user.id, (tx) =>
      tx.question.create({
        data: {
          id,
          authorId: user.id,
          trackId: target.trackId,
          targetKind: input.target.kind,
          targetId: input.target.id,
          title: input.title ?? null,
          body: input.body,
        },
      }),
    );
    return { id };
  }

  async answer(user: AuthUser, questionId: string, input: CreateAnswerInput) {
    const question = await this.prisma.question.findUnique({ where: { id: questionId } });
    if (!question) throw DomainError.notFound('Question');
    assertNotHidden(question.status as QuestionStatus);
    const kind = question.targetKind as QaTarget;
    // 404 when the lesson or exercise is no longer published.
    const target = await this.resolve({ kind, id: question.targetId });
    const id = newId();
    await this.underDailyLimit(user.id, (tx) =>
      tx.answer.create({ data: { id, questionId, authorId: user.id, body: input.body } }),
    );
    const event: QaAnswerPostedEvent = {
      answerId: id,
      questionId,
      askerId: question.authorId,
      answererId: user.id,
      answererLogin: user.githubLogin,
      notifyAsker: notifiesAsker(question.authorId, user.id),
      targetTitle: target.title,
      link: questionLink(kind, question.targetId, questionId),
    };
    await this.events.emitAsync(QaEvents.AnswerPosted, event);
    return { id };
  }

  async updateQuestion(viewer: AuthUser, id: string, input: UpdateQuestionInput): Promise<void> {
    const staff = isQaStaff(viewer.roles);
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: { track: { select: { slug: true } } },
    });
    if (!question || !isVisible({ hidden: question.status === 'hidden', staff })) {
      throw DomainError.notFound('Question');
    }
    const from = question.status as QuestionStatus;
    let to: QuestionStatus;
    if ('hidden' in input) {
      this.assertStaff(staff);
      if ((from === 'hidden') === input.hidden) throw staleChange();
      to = statusAfterHide(input.hidden);
    } else {
      if (!canResolve({ staff, isAsker: question.authorId === viewer.id })) {
        throw DomainError.forbidden('Chỉ người hỏi, mentor và admin đánh dấu được.');
      }
      to = assertResolveChange(from, input.resolved);
    }
    // Only the status the viewer saw changes: two clicks at once make one change.
    const { count } = await this.prisma.question.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    if (count === 0) throw staleChange();
    if ('hidden' in input) {
      await this.moderated(viewer, 'question', id, question, input.hidden);
      if (input.hidden) await this.reports.closeOnHide(viewer.id, 'question', id, question);
    }
  }

  async updateAnswer(viewer: AuthUser, id: string, input: UpdateAnswerInput): Promise<void> {
    const staff = isQaStaff(viewer.roles);
    const answer = await this.prisma.answer.findUnique({
      where: { id },
      include: { question: { include: { track: { select: { slug: true } } } } },
    });
    const question = answer?.question;
    if (
      !answer ||
      !question ||
      !isVisible({ hidden: answer.hidden || question.status === 'hidden', staff })
    ) {
      throw DomainError.notFound('Answer');
    }
    if ('hidden' in input) {
      this.assertStaff(staff);
      if (answer.hidden === input.hidden) throw staleChange();
      await this.prisma.answer.update({ where: { id }, data: { hidden: input.hidden } });
      await this.moderated(
        viewer,
        'answer',
        id,
        { ...question, authorId: answer.authorId },
        input.hidden,
      );
      if (input.hidden) await this.reports.closeOnHide(viewer.id, 'answer', id, question);
      return;
    }
    if (!canResolve({ staff, isAsker: question.authorId === viewer.id })) {
      throw DomainError.forbidden('Chỉ người hỏi, mentor và admin đánh dấu được.');
    }
    await this.prisma.answer.update({ where: { id }, data: { helpful: input.helpful } });
  }

  private moderated(
    viewer: AuthUser,
    entity: 'question' | 'answer',
    entityId: string,
    q: { id: string; authorId: string; track: { slug: string } },
    hidden: boolean,
  ) {
    const event: QaModeratedEvent = {
      actorId: viewer.id,
      entity,
      entityId,
      questionId: q.id,
      authorId: q.authorId,
      hidden,
      trackSlug: q.track.slug,
    };
    return this.events.emitAsync(QaEvents.Moderated, event);
  }

  private assertStaff(staff: boolean): void {
    // The controller lets any member PATCH (the asker resolves); hiding is staff only.
    if (!staff) throw DomainError.forbidden('Chỉ mentor và admin ẩn được bài viết.');
  }

  /**
   * One member's posts are counted and written one at a time: without the lock, parallel
   * requests could all count 19 and all be saved. Same pattern as content reports; the
   * key differs so the two limits never wait for each other.
   */
  private async underDailyLimit(
    userId: string,
    write: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`qa:${userId}`}, 0))`;
      const since = dailyLimitSince(this.clock.now());
      const where = { authorId: userId, createdAt: { gte: since } };
      const [questions, answers] = await Promise.all([
        tx.question.count({ where }),
        tx.answer.count({ where }),
      ]);
      assertUnderDailyLimit(questions + answers);
      await write(tx);
    });
  }

  /** Track and title of a published lesson or exercise; 404 for anything not active. */
  private async resolve(target: QaTargetInput): Promise<{ trackId: string; title: string }> {
    if (target.kind === 'lesson') {
      const lesson = await this.catalog.lesson(target.id);
      return { trackId: lesson.track.id, title: lesson.title };
    }
    const exercise = await this.catalog.exercise(target.id);
    return { trackId: exercise.track.id, title: exercise.title };
  }
}
