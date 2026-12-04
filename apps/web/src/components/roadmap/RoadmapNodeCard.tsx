'use client';

import { forwardRef } from 'react';
import type { RoadmapNodeProgress, RoadmapNodeView } from '@hub/shared';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { Icon } from '@/components/ui/Icon';
import { isExternalHref } from '@/lib/club';
import { kickerOf, nodeAnchor, PANEL_ID, plannedResourceOf, statusLabel } from './roadmap';

const FRAME: Record<RoadmapNodeProgress['status'] | 'guest' | 'planned', string> = {
  done: 'border-success-line bg-success-soft',
  in_progress: 'border-brand-500 bg-[var(--surface)]',
  not_started: 'border-[var(--border)] bg-[var(--surface)]',
  guest: 'border-[var(--border)] bg-[var(--surface)]',
  planned: 'border-dashed border-[var(--border)] bg-[var(--bg)]',
};

/**
 * One topic on "Bản đồ học" (learning-hub#187, #231, #243): a whole track, one chapter of a
 * track, or a planned topic (with optional temporary resource link). The card opens the detail
 * panel via the stretched button; external resource link sits above it as a sibling so
 * interactive elements never nest.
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
  const externalResource = plannedResourceOf(node);
  return (
    <div
      id={nodeAnchor(node.id)}
      onMouseEnter={() => onPoint(true)}
      onMouseLeave={() => onPoint(false)}
      className={`group/node relative scroll-mt-24 rounded-xl border-2 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${frame} ${
        selected ? 'ring-2 ring-brand-solid ring-offset-2 ring-offset-[var(--bg)]' : ''
      }`}
    >
      {(current || relation) && (
        <span className="absolute -top-3 left-3 z-[2] flex flex-wrap gap-1">
          {current && (
            <span className="rounded-full bg-brand-solid px-2 py-0.5 text-xs font-semibold text-white">
              Bạn đang ở đây
            </span>
          )}
          {relation && (
            <span className="rounded-full border border-info-line bg-info-soft px-2 py-0.5 text-xs font-semibold text-info">
              {relation}
            </span>
          )}
        </span>
      )}

      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={selected}
        aria-controls={selected ? PANEL_ID : undefined}
        aria-current={current ? 'step' : undefined}
        onClick={onOpen}
        onFocus={() => onPoint(true)}
        onBlur={() => onPoint(false)}
        className="block w-full text-left after:absolute after:inset-0 after:z-[1] after:rounded-xl"
      >
        <span className="muted inline-flex items-center gap-1 text-xs font-medium">
          {node.kind === 'planned' && <Icon name="pending" size="sm" />}
          {kickerOf(node)}
        </span>
        <span className="mt-1 block font-semibold leading-snug group-hover/node:text-brand">
          {node.title}
        </span>
        {node.summary && (
          <span className="muted mt-1.5 line-clamp-2 text-sm">
            {plainInlineMarkdown(node.summary)}
          </span>
        )}
        {status && <NodeStatus status={status} />}
      </button>

      {externalResource && (
        <a
          href={externalResource.href}
          {...(isExternalHref(externalResource.href)
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          className="relative z-[2] mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand underline underline-offset-4 hover:text-brand-700"
        >
          {externalResource.label}
          {isExternalHref(externalResource.href) && <Icon name="external" size="sm" />}
        </a>
      )}
    </div>
  );
});

function NodeStatus({ status }: { status: RoadmapNodeProgress }) {
  const icon = status.status === 'done' ? '✓' : status.status === 'in_progress' ? '◐' : '○';
  const tone =
    status.status === 'done'
      ? 'text-success'
      : status.status === 'in_progress'
        ? 'text-brand'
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
            className="block h-full rounded-full bg-brand-solid"
            style={{ width: `${Math.round(status.percent)}%` }}
          />
        </span>
      )}
    </span>
  );
}
