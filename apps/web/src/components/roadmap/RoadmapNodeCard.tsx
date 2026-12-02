import Link from 'next/link';
import type { RoadmapNodeProgress, RoadmapNodeView } from '@hub/shared';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { LEVEL_LABEL } from '@/lib/labels';
import { statusLabel, type Relation } from './roadmap';

/** Anchor of a node on /roadmap, so the relation words can jump to it. */
export const nodeAnchor = (id: string) => `node-${id}`;

const FRAME: Record<RoadmapNodeProgress['status'] | 'guest' | 'planned', string> = {
  done: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950',
  in_progress: 'border-brand-500 bg-[var(--surface)]',
  not_started: 'border-[var(--border)] bg-[var(--surface)]',
  guest: 'border-[var(--border)] bg-[var(--surface)]',
  planned: 'border-dashed border-[var(--border)] bg-transparent',
};

/**
 * One topic on "Bản đồ học" (learning-hub#187): a whole track, one chapter of a track, or a
 * topic with no content yet. Only the title is a link (the summary may hold links of its
 * own). The status is written in words next to its icon, and the relations are written out
 * too: on wide screens they are also drawn as lines, which screen readers do not get.
 */
export function RoadmapNodeCard({
  node,
  status,
  relations,
  current,
}: {
  node: RoadmapNodeView;
  /** null for guests and planned topics */
  status: RoadmapNodeProgress | null;
  relations: Relation[];
  /** "Bạn đang ở đây": the member's most recent active track */
  current: boolean;
}) {
  const frame = FRAME[node.kind === 'planned' ? 'planned' : (status?.status ?? 'guest')];
  return (
    <article
      id={nodeAnchor(node.id)}
      data-roadmap-node={node.id}
      aria-current={current ? 'step' : undefined}
      className={`relative scroll-mt-24 rounded-xl border-2 p-4 shadow-sm ${frame} ${
        current ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-[var(--bg)]' : ''
      }`}
    >
      {current && (
        <span className="absolute -top-3 left-3 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">
          Bạn đang ở đây
        </span>
      )}
      <p className="muted text-xs font-medium">{kicker(node)}</p>
      <h3 className="mt-1 font-semibold leading-snug">
        {node.href ? (
          <Link href={node.href} className="hover:text-brand-700 hover:underline">
            {node.title}
          </Link>
        ) : (
          node.title
        )}
      </h3>
      {node.summary && (
        <p className="muted mt-1.5 line-clamp-3 text-sm">
          <InlineMarkdown text={node.summary} />
        </p>
      )}

      {status && <NodeStatus title={node.title} status={status} />}

      {relations.length > 0 && (
        // Drawn as lines on wide screens; kept as words for phones and screen readers.
        <ul className="mt-3 space-y-1 border-t border-[var(--border)] pt-2 text-xs lg:sr-only">
          {relations.map((rel) => (
            <li key={rel.label}>
              <span className="font-medium">{rel.label}: </span>
              {rel.nodes.map((n, i) => (
                <span key={n.id}>
                  {i > 0 && ', '}
                  <a href={`#${nodeAnchor(n.id)}`} className="text-brand-600 hover:underline">
                    {n.title}
                  </a>
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function kicker(node: RoadmapNodeView): string {
  if (node.kind === 'planned') return '⏳ Sắp có';
  if (node.kind === 'module') return `Chương ${node.modulePosition} · ${node.trackTitle}`;
  const level = node.level ? LEVEL_LABEL[node.level] : 'Lộ trình';
  return node.estHours ? `${level} · ~${node.estHours} giờ` : level;
}

function NodeStatus({ title, status }: { title: string; status: RoadmapNodeProgress }) {
  const icon = status.status === 'done' ? '✓' : status.status === 'in_progress' ? '◐' : '○';
  const tone =
    status.status === 'done'
      ? 'text-emerald-700 dark:text-emerald-300'
      : status.status === 'in_progress'
        ? 'text-brand-600'
        : 'muted';
  return (
    <div className="mt-3">
      <p className={`text-xs font-semibold ${tone}`}>
        <span aria-hidden="true">{icon} </span>
        {statusLabel(status)}
      </p>
      {status.status === 'in_progress' && (
        <div className="mt-1.5">
          <ProgressBar percent={status.percent} label={`Tiến độ ${title}`} showValue={false} />
        </div>
      )}
    </div>
  );
}
