import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COHORT_CODE_PATTERN, type CohortPage } from '@hub/shared';
import { formatDay, standingLabel, weekLabel } from '@/components/cohort/cohort-format';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { api, ApiError } from '@/lib/api';

export const metadata: Metadata = { title: 'Đợt học' };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string | string[] }>;
};

/**
 * Cohort page (learning-hub#134): the viewer's own cohort, or `?code=` for mentors and
 * admins. Only percentages per milestone and the viewer's own standing: never who is behind.
 */
export default async function CohortProgressPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { code } = await searchParams;
  const query = typeof code === 'string' && COHORT_CODE_PATTERN.test(code) ? `?code=${code}` : '';
  let page: CohortPage;
  try {
    page = (await api<{ data: CohortPage }>(`/tracks/${encodeURIComponent(slug)}/cohort${query}`))
      .data;
  } catch (e) {
    // no cohort, someone else's cohort, or a bad slug: the same not-found page
    if (e instanceof ApiError && [403, 404, 422].includes(e.problem.status)) notFound();
    throw e;
  }

  return (
    <article className="space-y-6">
      <header className="space-y-1">
        <Link
          href={`/tracks/${encodeURIComponent(slug)}`}
          className="muted text-sm hover:underline"
        >
          ← {page.track.title}
        </Link>
        <h1 className="text-2xl font-bold">Đợt {page.title}</h1>
        <p className="muted text-sm">
          {formatDay(page.startsOn)} – {formatDay(page.endsOn)} · {weekLabel(page.week)} ·{' '}
          {page.learners} người học
        </p>
      </header>

      {page.standing && (
        <p className="surface rounded-xl p-4">
          Tiến độ của bạn: <strong>{standingLabel(page.standing)}</strong>
        </p>
      )}

      <section aria-labelledby="milestones-title" className="surface rounded-xl p-5">
        <h2 id="milestones-title" className="font-semibold">
          Mốc của đợt
        </h2>
        {page.milestones.length === 0 ? (
          <p className="muted mt-3 text-sm">Đợt này chưa có mốc nào.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {page.milestones.map((m) => (
              <li key={m.position} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {m.position}. {m.title}
                    {m.done && (
                      <span className="ml-2 text-sm text-emerald-700 dark:text-emerald-300">
                        ✓ Bạn đã xong
                      </span>
                    )}
                  </span>
                  <span className="muted text-sm">
                    Chương {m.moduleTitle} · hạn {formatDay(m.dueOn)}
                  </span>
                </div>
                <ProgressBar
                  percent={m.reachedPercent}
                  label={`Người trong đợt đã đạt mốc ${m.position}`}
                  showValue={false}
                />
                <p className="muted text-xs">{m.reachedPercent}% người trong đợt đã đạt mốc này</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
}
