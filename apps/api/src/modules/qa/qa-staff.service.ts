import { Injectable } from '@nestjs/common';
import type {
  QaPlace,
  QaPost,
  QaReportedPost,
  QaStaffInbox,
  QaTarget,
  QaUnansweredQuestion,
} from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { MentorTracksReader } from '../mentorship/mentor-tracks.reader';
import {
  excerpt,
  groupReports,
  isQaStaff,
  questionLink,
  unansweredScope,
  unansweredWhere,
} from './qa-rules';
import { AUTHOR_SELECT, toAuthor } from './qa-queries';

/** Open reports read at once; a club rarely has more, and the oldest come first. */
const REPORT_LIMIT = 200;
/** Unanswered questions listed, oldest first (they waited longest). */
const UNANSWERED_LIMIT = 50;

const QUESTION_SELECT = {
  id: true,
  title: true,
  body: true,
  status: true,
  targetKind: true,
  targetId: true,
  createdAt: true,
  author: AUTHOR_SELECT,
  track: { select: { slug: true, title: true } },
} as const;

interface QuestionRow {
  id: string;
  targetKind: string;
  targetId: string;
  track: { slug: string; title: string };
}

/**
 * The staff page "Hỏi đáp" (/admin/qa, learning-hub#139 part 2): reported posts in every
 * track (any mentor may hide anywhere) and the open questions nobody answered yet in the
 * tracks the viewer looks after (#120; admins: all). Hidden posts are left out of the
 * unanswered list, and nothing here is beyond what staff already see on the lesson pages.
 */
@Injectable()
export class QaStaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mentorTracks: MentorTracksReader,
  ) {}

  async inbox(viewer: AuthUser): Promise<QaStaffInbox> {
    // The controller already requires the mentor role (admin passes); checked again here.
    if (!isQaStaff(viewer.roles)) throw DomainError.forbidden();
    const admin = viewer.roles.includes('admin');
    const scope = unansweredScope(
      viewer.roles,
      admin ? [] : await this.mentorTracks.activeFor(viewer.id),
    );
    const trackIds = scope === 'all' ? 'all' : scope.map((t) => t.id);
    const noTracks = trackIds !== 'all' && trackIds.length === 0;
    const [reported, unanswered] = await Promise.all([
      this.reported(),
      noTracks ? [] : this.unanswered(trackIds),
    ]);
    return { reported, unanswered, scope: scope === 'all' ? 'all' : scope.map((t) => t.title) };
  }

  private async unanswered(trackIds: 'all' | string[]): Promise<QaUnansweredQuestion[]> {
    const rows = await this.prisma.question.findMany({
      where: unansweredWhere(trackIds),
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: UNANSWERED_LIMIT,
      select: QUESTION_SELECT,
    });
    const titles = await this.titles(rows);
    // A lesson or exercise no longer published takes no answers: nothing to do there.
    return rows.flatMap((q): QaUnansweredQuestion[] => {
      const place = toPlace(q, titles);
      if (place.title === null) return [];
      return [
        {
          id: q.id,
          title: q.title,
          excerpt: excerpt(q.body),
          author: toAuthor(q.author),
          place,
          createdAt: q.createdAt.toISOString(),
        },
      ];
    });
  }

  private async reported(): Promise<QaReportedPost[]> {
    const rows = await this.prisma.qaReport.findMany({
      where: { status: 'open' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: REPORT_LIMIT,
      select: {
        reason: true,
        createdAt: true,
        questionId: true,
        answerId: true,
        reporter: { select: { githubLogin: true } },
      },
    });
    const groups = groupReports(
      rows.flatMap((r) => {
        const post: QaPost = r.questionId ? 'question' : 'answer';
        const postId = r.questionId ?? r.answerId;
        return postId ? [{ ...r, post, postId }] : [];
      }),
    );
    const idsOf = (post: QaPost) => groups.filter((g) => g.post === post).map((g) => g.postId);
    const [questions, answers] = await Promise.all([
      this.prisma.question.findMany({
        where: { id: { in: idsOf('question') } },
        select: QUESTION_SELECT,
      }),
      this.prisma.answer.findMany({
        where: { id: { in: idsOf('answer') } },
        select: {
          id: true,
          body: true,
          hidden: true,
          author: AUTHOR_SELECT,
          question: { select: QUESTION_SELECT },
        },
      }),
    ]);
    const titles = await this.titles([...questions, ...answers.map((a) => a.question)]);
    const questionById = new Map(questions.map((q) => [q.id, q]));
    const answerById = new Map(answers.map((a) => [a.id, a]));

    return groups.flatMap((g): QaReportedPost[] => {
      const reports = g.reports.map((r) => ({
        reporter: r.reporter.githubLogin,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
      }));
      if (g.post === 'question') {
        const q = questionById.get(g.postId);
        if (!q) return [];
        return [
          {
            post: g.post,
            id: q.id,
            questionId: q.id,
            author: toAuthor(q.author),
            excerpt: excerpt(q.title ? `${q.title}: ${q.body}` : q.body),
            hidden: q.status === 'hidden',
            place: toPlace(q, titles),
            reports,
          },
        ];
      }
      const a = answerById.get(g.postId);
      if (!a) return [];
      return [
        {
          post: g.post,
          id: a.id,
          questionId: a.question.id,
          author: toAuthor(a.author),
          excerpt: excerpt(a.body),
          hidden: a.hidden || a.question.status === 'hidden',
          place: toPlace(a.question, titles),
          reports,
        },
      ];
    });
  }

  /** Titles of the published lessons and exercises these questions are under. */
  private async titles(questions: QuestionRow[]): Promise<Map<string, string>> {
    const ids = (kind: QaTarget) => [
      ...new Set(questions.filter((q) => q.targetKind === kind).map((q) => q.targetId)),
    ];
    const where = (list: string[]) => ({ id: { in: list }, status: 'active' });
    const select = { id: true, title: true } as const;
    const [lessons, exercises] = await Promise.all([
      this.prisma.lesson.findMany({ where: where(ids('lesson')), select }),
      this.prisma.exercise.findMany({ where: where(ids('exercise')), select }),
    ]);
    return new Map([...lessons, ...exercises].map((t) => [t.id, t.title]));
  }
}

function toPlace(q: QuestionRow, titles: Map<string, string>): QaPlace {
  const kind = q.targetKind as QaTarget;
  return {
    kind,
    title: titles.get(q.targetId) ?? null,
    link: questionLink(kind, q.targetId, q.id),
    track: q.track,
  };
}
