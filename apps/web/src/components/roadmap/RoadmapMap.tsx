import type { CSSProperties } from 'react';
import type { MyRoadmapProgress, RoadmapView } from '@hub/shared';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { RoadmapCanvas } from './RoadmapCanvas';
import { RoadmapNodeCard } from './RoadmapNodeCard';
import { laneGroups, relationsOf, statusOf } from './roadmap';

/**
 * The map itself (learning-hub#187). Mobile first: each lane is a section with its topics in
 * a list, top to bottom, joined by a dashed line. From `lg` the sections become columns of
 * one grid (`lg:contents`), each topic on the row the API computed, and RoadmapCanvas draws
 * the lines. The lists keep `role="list"` because `display: contents` drops it in Safari.
 */
export function RoadmapMap({
  map,
  progress,
}: {
  map: RoadmapView;
  progress: MyRoadmapProgress | null;
}) {
  const groups = laneGroups(map);
  const currentId = progress?.current?.nodeId ?? null;
  return (
    <RoadmapCanvas columns={groups.length} edges={map.edges}>
      {groups.map((group) => {
        const headingId = `lane-${group.lane.id}`;
        return (
          <section
            key={group.lane.id}
            aria-labelledby={headingId}
            className="mt-10 first-of-type:mt-0 lg:contents"
          >
            <header
              style={{ '--col': group.column } as CSSProperties}
              className="lg:[grid-column:var(--col)] lg:[grid-row:1] lg:self-end"
            >
              <h2 id={headingId} className="text-lg font-bold">
                {group.lane.title}
              </h2>
              {group.lane.summary && (
                <p className="muted mt-0.5 text-sm">
                  <InlineMarkdown text={group.lane.summary} />
                </p>
              )}
            </header>
            <ol
              role="list"
              className="mt-4 space-y-5 border-l-2 border-dashed border-[var(--border)] pl-4 lg:contents"
            >
              {group.nodes.map((node) => (
                <li
                  key={node.id}
                  style={{ '--col': group.column, '--row': node.row + 2 } as CSSProperties}
                  className="lg:[grid-column:var(--col)] lg:[grid-row:var(--row)]"
                >
                  <RoadmapNodeCard
                    node={node}
                    status={statusOf(node, progress)}
                    relations={relationsOf(map, node.id)}
                    current={node.id === currentId}
                  />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </RoadmapCanvas>
  );
}

/** What the lines and frames mean. The lines only show on wide screens. */
export function RoadmapLegend({ signedIn }: { signedIn: boolean }) {
  return (
    <dl className="surface grid gap-x-6 gap-y-2 rounded-xl p-4 text-sm sm:grid-cols-2">
      <div className="hidden items-center gap-2 lg:flex">
        <dt>
          <svg aria-hidden="true" width="36" height="10" className="overflow-visible">
            <line x1="0" y1="5" x2="36" y2="5" strokeWidth="2" className="stroke-brand-600" />
          </svg>
        </dt>
        <dd>Cần học trước</dd>
      </div>
      <div className="hidden items-center gap-2 lg:flex">
        <dt>
          <svg aria-hidden="true" width="36" height="10" className="overflow-visible">
            <line x1="0" y1="5" x2="36" y2="5" strokeWidth="2" className="stroke-[var(--muted)]" />
          </svg>
        </dt>
        <dd>Nên học tiếp</dd>
      </div>
      <div className="hidden items-center gap-2 lg:flex">
        <dt>
          <svg aria-hidden="true" width="36" height="10" className="overflow-visible">
            <line
              x1="0"
              y1="5"
              x2="36"
              y2="5"
              strokeWidth="2"
              strokeDasharray="5 5"
              className="stroke-[var(--muted)]"
            />
          </svg>
        </dt>
        <dd>Liên quan, học khi muốn</dd>
      </div>
      <div className="flex items-center gap-2">
        <dt>
          <span
            aria-hidden="true"
            className="block h-4 w-9 rounded border-2 border-dashed border-[var(--border)]"
          />
        </dt>
        <dd>Sắp có, CLB đang soạn</dd>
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
  );
}
