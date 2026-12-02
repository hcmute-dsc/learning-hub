import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { QaPlace, QaReportedPost, QaStaffInbox, QaUnansweredQuestion } from '@hub/shared';
import { QaAction } from '@/components/qa/QaForms';
import { placeLabel, scopeNote } from '@/components/qa/qa-format';
import { api, getMe } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Hỏi đáp' };

/**
 * "Hỏi đáp" for mentors and admins (learning-hub#139 part 2), next to "Báo lỗi" where
 * mentors already handle what members send: posts members reported (every track, since
 * any mentor may hide a post), then open questions nobody answered yet in the tracks the
 * mentor looks after (#120; admins: all tracks). The API checks the roles again.
 */
export default async function QaStaffPage() {
  const me = await getMe();
  if (!me || !(me.roles.includes('mentor') || me.roles.includes('admin'))) notFound();
  const { data } = await api<{ data: QaStaffInbox }>('/qa/staff');

  return (
    <section className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold">Hỏi đáp</h1>
        <p className="muted mt-1 max-w-3xl text-sm">
          Bài thành viên báo cáo, và câu hỏi chưa ai trả lời. Trả lời hoặc ẩn bài ngay trên trang
          bài học, bài tập.
        </p>
      </header>

      <section aria-labelledby="reported-title" className="space-y-3">
        <h2 id="reported-title" className="text-lg font-semibold">
          Bị báo cáo ({data.reported.length})
        </h2>
        <p className="muted text-sm">
          Ẩn bài nếu không phù hợp; giữ bài thì bấm &quot;Bỏ qua báo cáo&quot;. Người viết không
          biết ai báo cáo.
        </p>
        {data.reported.length === 0 ? (
          <p className="muted text-sm italic">Không có bài nào bị báo cáo.</p>
        ) : (
          <ul className="space-y-3">
            {data.reported.map((p) => (
              <li key={`${p.post}-${p.id}`}>
                <ReportedCard post={p} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="unanswered-title" className="space-y-3">
        <h2 id="unanswered-title" className="text-lg font-semibold">
          Chưa có trả lời ({data.unanswered.length})
        </h2>
        <p className="muted text-sm">{scopeNote(data.scope)}</p>
        {data.unanswered.length === 0 ? (
          <p className="muted text-sm italic">Không có câu hỏi nào chờ trả lời.</p>
        ) : (
          <ul className="surface divide-y divide-[var(--border)] overflow-hidden rounded-xl">
            {data.unanswered.map((q) => (
              <li key={q.id}>
                <UnansweredRow question={q} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function Place({ place }: { place: QaPlace }) {
  return (
    <Link href={place.link} className="font-medium hover:underline">
      {placeLabel(place)}
    </Link>
  );
}

function ReportedCard({ post: p }: { post: QaReportedPost }) {
  const what = p.post === 'question' ? 'câu hỏi' : 'câu trả lời';
  const path = `/qa/${p.post === 'question' ? 'questions' : 'answers'}/${encodeURIComponent(p.id)}`;
  return (
    <article className="surface space-y-2 rounded-xl p-4">
      <p className="text-sm">
        <span className="muted">
          Một {what} của @{p.author.githubLogin} ·{' '}
        </span>
        <Place place={p.place} />
        {p.hidden && <span className="muted"> · đã ẩn</span>}
      </p>
      {/* Plain text on purpose: a short line of member text, no Markdown rendered here. */}
      <blockquote className="border-l-2 border-[var(--border)] pl-3 text-sm break-words">
        {p.excerpt}
      </blockquote>
      <ul className="space-y-1 text-sm">
        {p.reports.map((r) => (
          <li key={`${r.reporter}-${r.createdAt}`}>
            <span className="muted">
              @{r.reporter} · {formatDateTime(r.createdAt)}:
            </span>{' '}
            {r.reason ?? <span className="muted italic">không ghi lý do</span>}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4">
        {!p.hidden && (
          <QaAction
            path={path}
            body={{ hidden: true }}
            label={`Ẩn ${what}`}
            confirmText={`Ẩn ${what} này với thành viên?`}
          />
        )}
        <QaAction
          path="/qa/reports/dismiss"
          method="POST"
          body={{ post: p.post, id: p.id }}
          label="Bỏ qua báo cáo (giữ bài)"
        />
      </div>
    </article>
  );
}

function UnansweredRow({ question: q }: { question: QaUnansweredQuestion }) {
  return (
    <div className="space-y-1 p-4 text-sm">
      <p>
        <Place place={q.place} />
        <span className="muted">
          {' '}
          · @{q.author.githubLogin} · {formatDateTime(q.createdAt)}
        </span>
      </p>
      <p className="break-words">
        {q.title && <span className="font-medium">{q.title}: </span>}
        {q.excerpt}
      </p>
    </div>
  );
}
