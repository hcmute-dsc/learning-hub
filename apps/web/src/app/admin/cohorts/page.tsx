import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { AdminCohortsView } from '@hub/shared';
import { CohortForm } from '@/components/cohort/CohortForm';
import { CohortRowActions } from '@/components/cohort/CohortRowActions';
import { cohortPageHref, formatDay } from '@/components/cohort/cohort-format';
import { api, getMe } from '@/lib/api';

export const metadata: Metadata = { title: 'Đợt học' };

/**
 * Admin "Đợt học" (learning-hub#134): cohorts of a track with weekly milestones. Members
 * join with the invitation link. Admin only; the API checks the role again.
 */
export default async function CohortsAdminPage() {
  const me = await getMe();
  if (!me?.roles.includes('admin')) notFound();
  const { cohorts, tracks } = (await api<{ data: AdminCohortsView }>('/admin/cohorts')).data;

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Đợt học</h1>
        <p className="muted mt-1 max-w-2xl text-sm">
          Mỗi đợt có ngày bắt đầu, ngày kết thúc và các mốc theo tuần (xong một chương trước một
          ngày). Gửi link mời để thành viên tham gia; trang đợt chỉ hiện tỉ lệ, không hiện tên ai
          đang chậm.
        </p>
      </header>

      <section aria-labelledby="cohort-list" className="surface rounded-xl p-5">
        <h2 id="cohort-list" className="font-semibold">
          Các đợt ({cohorts.length})
        </h2>
        {cohorts.length === 0 ? (
          <p className="muted mt-3 text-sm">Chưa có đợt học nào.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border)]">
            {cohorts.map((c) => (
              <li key={c.id} className="space-y-2 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <Link
                      href={cohortPageHref(c.track.slug, c.code)}
                      className="font-medium hover:underline"
                    >
                      {c.title}
                    </Link>
                    <span className="muted ml-2 text-sm">
                      {c.track.title} · <code>{c.code}</code>
                    </span>
                  </div>
                  <span className="muted text-sm">
                    {formatDay(c.startsOn)} – {formatDay(c.endsOn)} · {c.members} người ·{' '}
                    {c.milestones.length} mốc
                  </span>
                </div>
                <CohortRowActions cohort={c} tracks={tracks} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="cohort-new" className="surface rounded-xl p-5">
        <h2 id="cohort-new" className="mb-3 font-semibold">
          Tạo đợt mới
        </h2>
        {tracks.length === 0 ? (
          <p className="muted text-sm">Chưa có track nào đang mở.</p>
        ) : (
          <CohortForm tracks={tracks} />
        )}
      </section>
    </section>
  );
}
