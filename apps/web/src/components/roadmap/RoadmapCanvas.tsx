'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { RoadmapEdgeView } from '@hub/shared';
import { edgePath, type Box } from './roadmap';

/** Wide screens draw the map as a grid with lines; phones stack the lanes (Tailwind `lg`). */
const WIDE = '(min-width: 1024px)';

const STROKE: Record<
  RoadmapEdgeView['kind'],
  { className: string; dash?: string; arrow: boolean }
> = {
  prerequisite: { className: 'stroke-brand-600', arrow: true },
  next: { className: 'stroke-[var(--muted)]', arrow: true },
  optional: { className: 'stroke-[var(--muted)]', dash: '5 5', arrow: false },
};

interface Line {
  key: string;
  d: string;
  kind: RoadmapEdgeView['kind'];
}

/**
 * The grid of "Bản đồ học" (learning-hub#187) and the lines between its cards. Cards are
 * server-rendered children placed with CSS grid; this component only measures them and
 * draws one SVG path per edge (no graph library). Lines are decoration: aria-hidden, and
 * every relation is also written on the card (RoadmapNodeCard). Phones get no lines.
 */
export function RoadmapCanvas({
  columns,
  edges,
  children,
}: {
  columns: number;
  edges: RoadmapEdgeView[];
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const wide = window.matchMedia(WIDE);
    const measure = () => {
      if (!wide.matches) {
        setLines([]);
        return;
      }
      const origin = root.getBoundingClientRect();
      const box = (id: string): Box | null => {
        const el = root.querySelector<HTMLElement>(`[data-roadmap-node="${CSS.escape(id)}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height };
      };
      const next: Line[] = [];
      for (const e of edges) {
        const from = box(e.from);
        const to = box(e.to);
        if (from && to)
          next.push({ key: `${e.from}>${e.to}`, d: edgePath(from, to), kind: e.kind });
      }
      setLines(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    wide.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      wide.removeEventListener('change', measure);
    };
  }, [edges]);

  return (
    <div
      ref={ref}
      style={{ '--roadmap-columns': columns } as CSSProperties}
      className="relative lg:grid lg:grid-cols-[repeat(var(--roadmap-columns),minmax(0,1fr))] lg:items-start lg:gap-x-8 lg:gap-y-12"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible lg:block"
      >
        <defs>
          <marker
            id="roadmap-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-[var(--muted)]" />
          </marker>
          <marker
            id="roadmap-arrow-strong"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-brand-600" />
          </marker>
        </defs>
        {lines.map((line) => {
          const style = STROKE[line.kind];
          const marker =
            line.kind === 'prerequisite'
              ? 'roadmap-arrow-strong'
              : style.arrow
                ? 'roadmap-arrow'
                : null;
          return (
            <path
              key={line.key}
              d={line.d}
              fill="none"
              strokeWidth={2}
              strokeDasharray={style.dash}
              markerEnd={marker ? `url(#${marker})` : undefined}
              className={style.className}
            />
          );
        })}
      </svg>
      {children}
    </div>
  );
}
