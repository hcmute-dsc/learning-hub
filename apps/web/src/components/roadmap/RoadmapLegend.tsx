import type { RoadmapEdgeKind } from '@hub/shared';
import { EDGE_STYLE } from './graph-layout';

const LINES: [RoadmapEdgeKind, string][] = [
  ['prerequisite', 'Cần học trước'],
  ['next', 'Nên học tiếp'],
  ['optional', 'Liên quan, học khi muốn'],
];

/**
 * What the frames and lines on "Bản đồ học" mean (learning-hub#187, #231, #298). The lines
 * are only drawn on the graph, from `lg`; on phones pointing at or opening a topic lights up
 * its relations instead.
 */
export function RoadmapLegend({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="surface rounded-xl p-4 text-sm">
      <p className="font-medium">
        Bấm vào một ô để xem chi tiết: các chương, chủ đề cần học trước và nên học tiếp.
      </p>
      <p className="muted mt-1 hidden lg:block">
        Kéo sơ đồ để di chuyển; giữ Ctrl và cuộn chuột (hoặc dùng nút +/−) để phóng to, thu nhỏ.
      </p>
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {LINES.map(([kind, label]) => (
          <div key={kind} className="hidden items-center gap-2 lg:flex">
            <dt>
              <svg aria-hidden="true" width="36" height="10" className="overflow-visible">
                <line
                  x1="0"
                  y1="5"
                  x2="36"
                  y2="5"
                  strokeWidth="2"
                  strokeDasharray={EDGE_STYLE[kind].dash}
                  className={EDGE_STYLE[kind].line}
                />
              </svg>
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <dt>
            <span
              aria-hidden="true"
              className="block h-4 w-9 rounded border-2 border-dashed border-[var(--border)]"
            />
          </dt>
          <dd>Sắp có, CLB đang soạn</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt>
            <span
              aria-hidden="true"
              className="block rounded-full border border-brand-500 px-1.5 text-xs font-semibold text-brand-700 dark:text-brand-100"
            >
              Cần học trước
            </span>
          </dt>
          <dd>Quan hệ với ô bạn đang chọn</dd>
        </div>
        {signedIn && (
          <>
            <div className="flex items-center gap-2">
              <dt className="w-9 text-center font-semibold text-emerald-700 dark:text-emerald-300">
                ✓
              </dt>
              <dd>Bạn đã học xong</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="w-9 text-center font-semibold text-brand-600">◐</dt>
              <dd>Bạn đang học</dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}
