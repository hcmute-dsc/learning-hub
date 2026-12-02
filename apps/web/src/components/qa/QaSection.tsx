import Link from 'next/link';
import type { AnswerView, QaAuthor, QaTargetInput, QaThread, QuestionView } from '@hub/shared';
import { Markdown } from '@/components/markdown/Markdown';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import type { Tone } from '@/components/ui/tone';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { AnswerForm, AskForm, QaAction, ReportForm } from './QaForms';
import { questionTag, reportControl, reportedTag, sectionTitle, SPOILER_NOTE } from './qa-format';

const TAG_TONE: Record<'open' | 'done' | 'hidden', Tone> = {
  open: 'warning',
  done: 'success',
  hidden: 'neutral',
};

/**
 * "Hỏi đáp" at the bottom of a lesson or exercise page (learning-hub#139). Post text is
 * member Markdown, rendered with from="member" (no raw HTML, no images loaded; #125).
 * On an exercise the API leaves out answer text the viewer may not see yet (spoilers).
 */
export async function QaSection({ target }: { target: QaTargetInput }) {
  let thread: QaThread;
  try {
    const query = new URLSearchParams({ kind: target.kind, id: target.id });
    thread = (await api<{ data: QaThread }>(`/qa/questions?${query}`)).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // redirects to /login keep working
    return (
      <section className="surface rounded-xl p-5">
        <h2 className="text-lg font-semibold">Hỏi đáp</h2>
        <p className="muted mt-2 text-sm">Chưa tải được phần hỏi đáp. Tải lại trang sau nhé.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="qa-title" className="surface space-y-5 rounded-xl p-5">
      <div>
        <h2 id="qa-title" className="flex items-center gap-2 text-lg font-semibold">
          <Icon name="qa" size="md" className="text-brand" />
          {sectionTitle(thread.questions.length)}
        </h2>
        <p className="muted mt-1 text-sm">
          Hỏi khi bạn vướng, trả lời khi bạn biết. Câu hỏi chưa ai trả lời hiện trước.
        </p>
      </div>
      {thread.spoilerHidden && (
        <p className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-sm">
          <Icon name="hidden" size="sm" className="muted" />
          {SPOILER_NOTE}
        </p>
      )}
      <AskForm target={target} />
      {thread.questions.length > 0 && (
        <ul className="space-y-4">
          {thread.questions.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              canModerate={thread.canModerate}
              spoilerHidden={thread.spoilerHidden}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestionCard({
  question: q,
  canModerate,
  spoilerHidden,
}: {
  question: QuestionView;
  canModerate: boolean;
  spoilerHidden: boolean;
}) {
  const tag = questionTag(q);
  const path = `/qa/questions/${encodeURIComponent(q.id)}`;
  const hidden = q.status === 'hidden';
  return (
    <li id={`q-${q.id}`} className="scroll-mt-24 rounded-lg border border-[var(--border)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TAG_TONE[tag.tone]}>{tag.label}</Badge>
        {q.title && <h3 className="font-semibold break-words">{q.title}</h3>}
      </div>
      <Byline author={q.author} at={q.createdAt} />
      <div className="mt-2 text-sm">
        <Markdown source={q.body} from="member" />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4">
        {q.canResolve && !hidden && (
          <QaAction
            path={path}
            body={{ resolved: q.status !== 'resolved' }}
            label={q.status === 'resolved' ? 'Mở lại câu hỏi' : 'Đánh dấu đã giải quyết'}
          />
        )}
        {canModerate && (
          <QaAction
            path={path}
            body={{ hidden: !hidden }}
            label={hidden ? 'Hiện lại' : 'Ẩn câu hỏi'}
            confirmText={hidden ? undefined : 'Ẩn câu hỏi này với thành viên?'}
          />
        )}
        {canModerate && <ReportedTag count={q.reportCount} />}
        <ReportControl
          path={path}
          canModerate={canModerate}
          post={{ mine: q.mine, reportedByMe: q.reportedByMe, hidden, covered: false }}
        />
      </div>

      {q.answers.length > 0 && (
        <ul className="mt-3 space-y-3 border-l-2 border-[var(--border)] pl-3 sm:pl-4">
          {q.answers.map((a) => (
            <AnswerItem key={a.id} answer={a} canResolve={q.canResolve} canModerate={canModerate} />
          ))}
        </ul>
      )}
      {spoilerHidden && q.answers.some((a) => a.body === null) && (
        <p className="muted mt-2 text-xs">Câu trả lời được che cho đến khi bạn làm xong bài.</p>
      )}
      {!hidden && (
        <div className="mt-3">
          <AnswerForm questionId={q.id} />
        </div>
      )}
    </li>
  );
}

function AnswerItem({
  answer: a,
  canResolve,
  canModerate,
}: {
  answer: AnswerView;
  canResolve: boolean;
  canModerate: boolean;
}) {
  const path = `/qa/answers/${encodeURIComponent(a.id)}`;
  return (
    <li className={a.hidden ? 'opacity-60' : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <Byline author={a.author} at={a.createdAt} />
        {a.helpful && <Badge tone="success">✓ Hữu ích</Badge>}
        {a.hidden && <Badge tone="neutral">Đã ẩn</Badge>}
      </div>
      {a.body === null ? (
        <p className="muted mt-1 flex items-center gap-1.5 text-sm italic">
          <Icon name="hidden" size="sm" />
          Đang che: làm xong bài để xem.
        </p>
      ) : (
        <div className="mt-1 text-sm">
          <Markdown source={a.body} from="member" />
        </div>
      )}
      <div className="flex flex-wrap gap-x-4">
        {canResolve && !a.hidden && (
          <QaAction
            path={path}
            body={{ helpful: !a.helpful }}
            label={a.helpful ? 'Bỏ đánh dấu hữu ích' : 'Đánh dấu hữu ích'}
          />
        )}
        {canModerate && (
          <QaAction
            path={path}
            body={{ hidden: !a.hidden }}
            label={a.hidden ? 'Hiện lại' : 'Ẩn câu trả lời'}
            confirmText={a.hidden ? undefined : 'Ẩn câu trả lời này với thành viên?'}
          />
        )}
        {canModerate && <ReportedTag count={a.reportCount} />}
        <ReportControl
          path={path}
          canModerate={canModerate}
          post={{
            mine: a.mine,
            reportedByMe: a.reportedByMe,
            hidden: a.hidden,
            covered: a.body === null,
          }}
        />
      </div>
    </li>
  );
}

/** "Báo cáo" (members) or "Đã báo cáo"; nothing for staff and own posts. */
function ReportControl({
  path,
  canModerate,
  post,
}: {
  path: string;
  canModerate: boolean;
  post: Parameters<typeof reportControl>[0];
}) {
  const control = reportControl(post, canModerate);
  if (control === 'none') return null;
  if (control === 'done') return <span className="muted text-xs">Đã báo cáo</span>;
  return <ReportForm path={`${path}/report`} />;
}

/** Staff only: how many open reports the post has; handled on /admin/qa or with "Ẩn". */
function ReportedTag({ count }: { count: number }) {
  const label = reportedTag(count);
  if (!label) return null;
  return (
    <Link
      href="/admin/qa"
      className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger hover:underline"
    >
      <Icon name="warning" size="sm" />
      {label}
    </Link>
  );
}

function Byline({ author, at }: { author: QaAuthor; at: string }) {
  return (
    <p className="muted mt-1 flex flex-wrap items-center gap-1.5 text-xs">
      <Avatar src={author.avatarUrl} size={20} />
      <Link href={`/u/${encodeURIComponent(author.githubLogin)}`} className="hover:underline">
        {author.displayName}
      </Link>
      {author.staff && <Badge tone="brand">Mentor</Badge>}
      <span>· {formatDateTime(at)}</span>
    </p>
  );
}
