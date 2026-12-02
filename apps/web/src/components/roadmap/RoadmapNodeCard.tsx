'use client';

import { forwardRef } from 'react';
import type { RoadmapNodeProgress, RoadmapNodeView } from '@hub/shared';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { kickerOf, statusLabel } from './roadmap';

/** Anchor of a node on /roadmap: `#node-<id>` opens its panel (shareable link). */
export const nodeAnchor = (id: string) => `node-${id}`;

/** Id of the detail panel, for `aria-controls`. */
export const PANEL_ID = 'roadmap-panel';

const FRAME: Record<RoadmapNodeProgress['status'] | 'guest' | 'planned', string> = {
  done: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950',
  in_progress: 'border-brand-500 bg-[var(--surface)]',
  not_started: 'border-[var(--border)] bg-[var(--surface)]',
  guest: 'border-[var(--border)] bg-[var(--surface)]',
  planned: 'border-dashed border-[var(--border)] bg-[var(--bg)]',
};

/**
 * One topic on "Bản đồ học" (learning-hub#187, #231): a whole track, one chapter of a
 * track, or a topic with no content yet. The whole card is a button that opens the detail
 * panel; links live in the panel. The status is written in words next to its icon.
 */
export const RoadmapNodeCard = forwardRef<
  HTMLButtonElement,
  {
    node: RoadmapNodeView;
    /** null for guests and planned topics */
    status: RoadmapNodeProgress | null;
    /** "Bạn đang ở đây": the member's most recent active track */
    current: boolean;
    selected: boolean;
    /** how this node relates to the selected one ("Cần học trước"…), or null */
    relation: string | null;
    onOpen: () => void;
    onPoint: (pointed: boolean) => void;
  }
>(function RoadmapNodeCard({ node, status, current, selected, relation, onOpen, onPoint }, ref) {
  const frame = FRAME[node.kind === 'planned' ? 'planned' : (status?.status ?? 'guest')];
  return (
    <button
      ref={ref}
      type="button"
      id={nodeAnchor(node.id)}
      aria-haspopup="dialog"
      aria-expanded={selected}
      aria-controls={selected ? PANEL_ID : undefined}
      aria-current={current ? 'step' : undefined}
      onClick={onOpen}
      onMouseEnter={() => onPoint(true)}
      onMouseLeave={() => onPoint(false)}
      onFocus={() => onPoint(true)}
      onBlur={() => onPoint(false)}
      className={`group/node relative block w-full scroll-mt-24 rounded-xl border-2 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${frame} ${
        selected ? 'ring-2 ring-brand-600 ring-offset-2 ring-offset-[var(--bg)]' : ''
      }`}
    >
      {(current || relation) && (
        <span className="absolute -top-3 left-3 flex flex-wrap gap-1">
          {current && (
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">
              Bạn đang ở đây
            </span>
          )}
          {relation && (
            <span className="rounded-full border border-brand-500 bg-[var(--bg)] px-2 py-0.5 text-xs font-semibold text-brand-700 dark:text-brand-100">
              {relation}
            </span>
          )}
        </span>
      )}
      <span className="muted block text-xs font-medium">
        {node.kind === 'planned' && <span aria-hidden="true">⏳ </span>}
        {kickerOf(node)}
      </span>
      <span className="mt-1 block font-semibold leading-snug group-hover/node:text-brand-700">
        {node.title}
      </span>
      {node.summary && (
        <span className="muted mt-1.5 line-clamp-2 text-sm">
          {plainInlineMarkdown(node.summary)}
        </span>
      )}
      {status && <NodeStatus status={status} />}
    </button>
  );
});

function NodeStatus({ status }: { status: RoadmapNodeProgress }) {
  const icon = status.status === 'done' ? '✓' : status.status === 'in_progress' ? '◐' : '○';
  const tone =
    status.status === 'done'
      ? 'text-emerald-700 dark:text-emerald-300'
      : status.status === 'in_progress'
        ? 'text-brand-600'
        : 'muted';
  return (
    <span className="mt-3 block">
      <span className={`block text-xs font-semibold ${tone}`}>
        <span aria-hidden="true">{icon} </span>
        {statusLabel(status)}
      </span>
      {status.status === 'in_progress' && (
        // the percent is already in the words above: the bar is decoration here
        <span
          aria-hidden="true"
          className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
        >
          <span
            className="block h-full rounded-full bg-brand-600"
            style={{ width: `${Math.round(status.percent)}%` }}
          />
        </span>
      )}
    </span>
  );
}
