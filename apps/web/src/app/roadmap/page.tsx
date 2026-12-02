import type { Metadata } from 'next';
import Link from 'next/link';
import type { MyRoadmapProgress, RoadmapView, TrackItemsProgress } from '@hub/shared';
import { itemHref } from '@/components/learn/links';
import { continueLabel } from '@/components/learn/track-cta';
import { layoutGraph } from '@/components/roadmap/graph-layout';
import type { GraphLayout } from '@/components/roadmap/graph-shape';
import { RoadmapExplorer } from '@/components/roadmap/RoadmapExplorer';
import { RoadmapLegend } from '@/components/roadmap/RoadmapLegend';
import { doneCount, nodeAnchor, nodeDetail, type NodeDetail } from '@/components/roadmap/roadmap';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { api, getMe } from '@/lib/api';
import type { TrackDetail } from '@/lib/track';
import { loginHref } from '@/lib/login-href';
import { publicPageMetadata } from '@/lib/seo';

/** Public (learning-hub#187), like the catalog: the map is the same for everyone. */
export const metadata: Metadata = publicPageMetadata({
  title: 'Bản đồ học',
  description:
    'Bản đồ các chủ đề học của HCMUTE DSC: học gì trước, học gì tiếp, các lộ trình liên quan với nhau thế nào, và bạn đang ở đâu.',
  path: '/roadmap',
});

/**
 * "Bản đồ học", like roadmap.sh (learning-hub#187): every topic across the tracks, how they
 * relate, and, for a signed-in member, where they are on it. The map comes from
 * roadmap.yaml in learning-hub-content (CONTENT-SPECIFICATION §3.11).
 */
export default async function RoadmapPage() {
  const me = await getMe();
  const signedIn = me?.status === 'active';
  const [{ data: map }, progress] = await Promise.all([
    api<{ data: RoadmapView }>('/roadmap'),
    signedIn
      ? api<{ data: MyRoadmapProgress }>('/me/roadmap').then((r) => r.data)
      : Promise.resolve(null),
  ]);
  const current = progress?.current
    ? map.nodes.find((n) => n.id === progress.current?.nodeId)
    : undefined;
  const count = progress ? doneCount(map, progress) : null;
  const [details, layout] = await Promise.all([loadDetails(map, progress), loadLayout(map)]);

  return (
    <section>
      <PageHeader
        title="Bản đồ học"
        description={
          <>
            Các chủ đề CLB đang dạy và cách chúng nối với nhau: học gì trước, học gì tiếp. Mỗi ô là
            một{' '}
            <Link href="/tracks" className="text-brand hover:underline">
              lộ trình
            </Link>{' '}
            hoặc một chương trong lộ trình; bấm vào một ô để xem chi tiết.
          </>
        }
      />

      {progress && (
        <div className="surface mt-6 rounded-xl p-4 text-sm">
          {current ? (
            <p>
              Bạn đang ở{' '}
              <a href={`#${nodeAnchor(current.id)}`} className="font-semibold hover:underline">
                {current.title}
              </a>
              {progress.current?.next && (
                <>
                  {' '}
                  ·{' '}
                  <Link
                    href={itemHref(progress.current.next)}
                    className="font-semibold text-brand hover:underline"
                  >
                    {continueLabel(progress.current.next.title)} →
                  </Link>
                </>
              )}
            </p>
          ) : (
            <p>Bạn chưa học lộ trình nào trên bản đồ. Chọn một ô ở hàng đầu tiên để bắt đầu.</p>
          )}
          {count && count.total > 0 && (
            <p className="muted mt-1">
              Đã xong {count.done}/{count.total} chủ đề.
            </p>
          )}
        </div>
      )}

      {map.nodes.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon="roadmap"
            title="Bản đồ học đang được chuẩn bị"
            description="Trong lúc chờ cập nhật bản đồ, bạn có thể xem thẳng danh sách lộ trình."
            action={
              <ButtonLink href="/tracks" variant="secondary">
                Xem lộ trình
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6">
            <RoadmapLegend signedIn={!!progress} />
          </div>
          <div className="mt-10">
            <RoadmapExplorer map={map} progress={progress} details={details} layout={layout} />
          </div>
        </>
      )}

      {!me && (
        <p className="muted mt-10 text-sm">
          <Link
            href={loginHref('/roadmap')}
            className="font-semibold text-brand-600 hover:underline"
          >
            Đăng nhập
          </Link>{' '}
          để thấy bạn đã học tới đâu trên bản đồ.
        </p>
      )}
    </section>
  );
}

/**
 * The data of every detail panel (learning-hub#231), built here so a click opens the panel at
 * once: the outline of each track on the map (public), and the member's item statuses for
 * the tracks they are enrolled in (those with a status on the map). A track that fails to
 * load only leaves its panels without chapters.
 */
async function loadDetails(
  map: RoadmapView,
  progress: MyRoadmapProgress | null,
): Promise<Record<string, NodeDetail>> {
  const slugs = [...new Set(map.nodes.flatMap((n) => (n.trackSlug ? [n.trackSlug] : [])))];
  const enrolled = new Set(
    map.nodes.filter((n) => n.trackSlug && progress?.nodes[n.id]).map((n) => n.trackSlug),
  );
  const load = <T,>(path: string): Promise<T | null> =>
    api<{ data: T }>(path).then(
      (r) => r.data,
      () => null,
    );
  const loaded = await Promise.all(
    slugs.map(async (slug) => {
      const path = `/tracks/${encodeURIComponent(slug)}`;
      const [track, items] = await Promise.all([
        load<TrackDetail>(path),
        enrolled.has(slug) ? load<TrackItemsProgress>(`${path}/progress`) : null,
      ]);
      return [slug, { track, items }] as const;
    }),
  );
  const bySlug = new Map(loaded);
  return Object.fromEntries(
    map.nodes.map((node) => {
      const data = node.trackSlug ? bySlug.get(node.trackSlug) : undefined;
      return [node.id, nodeDetail(map, node, data?.track ?? null, progress, data?.items ?? null)];
    }),
  );
}

/**
 * Positions of the graph view (learning-hub#298). The layout depends only on the map, which
 * changes only when content is published; it takes a few milliseconds, so it is computed on
 * each render instead of cached. If ELK fails, every screen gets the spine layout.
 */
async function loadLayout(map: RoadmapView): Promise<GraphLayout | null> {
  if (map.nodes.length === 0) return null;
  try {
    return await layoutGraph(map);
  } catch (e) {
    console.error('roadmap graph layout failed', e);
    return null;
  }
}
