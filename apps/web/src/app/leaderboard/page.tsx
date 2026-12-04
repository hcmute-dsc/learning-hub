import type { Metadata } from 'next';
import Link from 'next/link';
import type { Leaderboard, Paginated, TrackSummary } from '@hub/shared';
import { BoardFilters } from '@/components/leaderboard/BoardFilters';
import { Podium } from '@/components/leaderboard/Podium';
import { RankList } from '@/components/leaderboard/RankList';
import { ShareButtons } from '@/components/leaderboard/ShareButtons';
import {
  boardLayout,
  boardSearch,
  parseBoardQuery,
  pointsToTop3,
  splitPodium,
} from '@/components/leaderboard/board';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { api, apiOrNotFound } from '@/lib/api';

export const metadata: Metadata = { title: 'Bảng xếp hạng' };

/**
 * Opt-in leaderboard (E14, DECISIONS ADR-08, FRONTEND-DESIGN §13), redesigned in
 * learning-hub#88: a term or a week, optionally one track; top 3 on a podium, ranks
 * 4–10 below, the viewer's own rank, and a PNG to share. Only members who opted in
 * appear; no times, no speed, no all-time board, no "loser" styling. With one or two
 * people the podium becomes a list, and a viewer outside the top 3 sees how many points
 * are left to reach it (learning-hub#321).
 */
export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseBoardQuery(await searchParams);
  const search = boardSearch(query);
  const [{ data: board }, tracks] = await Promise.all([
    apiOrNotFound<{ data: Leaderboard }>(`/leaderboard${search ? `?${search}` : ''}`),
    api<Paginated<TrackSummary>>('/tracks?pageSize=100').then((p) => p.data),
  ]);
  const layout = boardLayout(board.top);
  const { podium, rest } = splitPodium(board.top);
  const gap = pointsToTop3(board.top, board.me);
  const meId = board.me?.user.id ?? null;
  const meShown = board.me && board.top.some((r) => r.user.id === meId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={
          board.track
            ? `Bảng xếp hạng · ${board.range.label} · ${board.track.title}`
            : `Bảng xếp hạng · ${board.range.label}`
        }
        description={`Bài chấm tự động hoặc được mentor duyệt: ${board.weights.graded} điểm. Bài tự đánh giá: ${board.weights.selfCheck} điểm. Không tính tốc độ. Chỉ có thành viên tự bật.`}
      />

      <BoardFilters
        query={query}
        range={board.range}
        tracks={tracks.map((t) => ({ slug: t.slug, title: t.title }))}
      />

      {!board.optedIn && (
        <section className="surface rounded-2xl p-4 text-sm">
          <p className="font-medium">Bạn chưa có tên trên bảng.</p>
          <p className="muted mt-1">
            Bảng chỉ hiện thành viên tự bật. Bật ở{' '}
            <Link href="/settings" className="text-brand-600 hover:underline">
              Cài đặt
            </Link>{' '}
            nếu bạn muốn, tắt lúc nào cũng được.
          </p>
        </section>
      )}

      <section aria-labelledby="board-heading" className="surface rounded-2xl p-4 sm:p-6">
        <h2 id="board-heading" className="sr-only">
          Top 10
        </h2>
        {layout === 'empty' ? (
          <EmptyState
            icon="leaderboard"
            title={`${board.range.period === 'week' ? 'Tuần' : 'Kỳ'} này chưa có ai trên bảng`}
            description="Thành viên tự bật bảng xếp hạng và hoàn thành bài học hoặc bài tập sẽ xuất hiện tại đây."
            action={
              <ButtonLink
                href={board.optedIn ? '/tracks' : '/settings'}
                variant="secondary"
                size="sm"
              >
                {board.optedIn ? 'Học tiếp các lộ trình' : 'Bật hiển thị trong Cài đặt'}
              </ButtonLink>
            }
          />
        ) : layout === 'list' ? (
          <RankList rows={board.top} meId={meId} />
        ) : (
          <>
            <Podium rows={podium} meId={meId} />
            {rest.length > 0 && (
              <div className="mt-6">
                <RankList rows={rest} meId={meId} start={3} />
              </div>
            )}
          </>
        )}

        {board.me && !meShown && (
          <div className="mt-6 border-t border-[var(--border)] pt-4">
            <h3 className="muted mb-2 text-xs font-semibold tracking-wide uppercase">
              Hạng của bạn
            </h3>
            <RankList rows={[board.me]} meId={meId} />
          </div>
        )}

        {gap !== null && (
          <p className="mt-4 flex items-center gap-1.5 text-sm font-medium">
            <Icon name="leaderboard" className="text-brand" />
            Bạn còn {gap} điểm nữa để vào top 3.
          </p>
        )}
      </section>

      <section className="surface rounded-2xl p-4 sm:p-6">
        <ShareButtons query={query} rangeId={board.range.id} disabled={board.top.length === 0} />
      </section>

      <p className="muted text-sm">
        Muốn xem mình đã học tới đâu?{' '}
        <Link href="/dashboard" className="text-brand-600 hover:underline">
          Mở bảng điều khiển
        </Link>
        .
      </p>
    </div>
  );
}
