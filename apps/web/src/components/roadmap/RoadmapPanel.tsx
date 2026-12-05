'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/button-styles';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/primitives/sheet';
import { PANEL_ID, statusLabel, type NodeDetail } from './roadmap';

/**
 * Details of one topic on "Bản đồ học" (learning-hub#231): a side panel on wide screens, a
 * bottom sheet on phones. It says what the topic teaches, its chapters with what the member
 * has done, how it relates to other topics (each a button that jumps to that topic), and the
 * one next step ("Bắt đầu học" / "Tiếp tục: …"). Esc or "Đóng" closes it; the explorer then
 * puts the focus back on the topic. Built on the shadcn Sheet (#287): focus trap and Esc come
 * from the primitive.
 */
export function RoadmapPanel({
  detail,
  onClose,
  onJump,
}: {
  detail: NodeDetail;
  onClose: () => void;
  onJump: (id: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  // move the focus into the panel each time it shows a new topic
  useEffect(() => {
    heading.current?.focus();
  }, [detail.id]);

  return (
    // Sheet is modal: the page behind is dimmed and a tap on it closes the panel (phones and
    // wide screens alike). Esc is handled by the primitive.
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        id={PANEL_ID}
        side="bottom"
        showCloseButton={false}
        className="max-h-[85vh] overflow-y-auto rounded-t-2xl border-[var(--border)] bg-[var(--bg)] p-5 shadow-2xl lg:inset-y-0 lg:right-0 lg:left-auto lg:h-full lg:max-h-none lg:w-[26rem] lg:max-w-none lg:rounded-none lg:border-t-0 lg:border-l lg:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="muted text-xs font-medium">{detail.kicker}</p>
            <SheetTitle
              ref={heading}
              tabIndex={-1}
              className="mt-1 text-xl font-bold leading-snug outline-none"
            >
              {detail.title}
            </SheetTitle>
            <SheetDescription className="sr-only">Chi tiết chủ đề {detail.title}</SheetDescription>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Đóng<span className="sr-only"> bảng chi tiết</span>
          </Button>
        </div>

        {detail.status && (
          <p className="mt-3 text-sm font-semibold">
            {statusLabel(detail.status)}
            {detail.status.items.total > 0 && (
              <span className="muted font-normal">
                {' '}
                · {detail.status.items.done}/{detail.status.items.total} bài
              </span>
            )}
          </p>
        )}

        {detail.summary && (
          <p className="mt-3 text-sm">
            <InlineMarkdown text={detail.summary} />
          </p>
        )}

        {detail.action ? (
          <div className="mt-4">
            <ButtonLink href={detail.action.href} variant="primary" block>
              {detail.action.label}
              <Icon name="next" size="sm" />
            </ButtonLink>
          </div>
        ) : (
          detail.kind === 'planned' && (
            <div className="mt-4 space-y-3 rounded-xl border border-dashed border-[var(--border)] p-3 text-sm">
              <p className="muted">
                CLB đang soạn chủ đề này.{' '}
                {detail.externalResource
                  ? 'Trong lúc chờ, bạn có thể học tạm theo tài liệu gợi ý bên dưới.'
                  : 'Bạn xem các chủ đề liên quan bên dưới trong lúc chờ nhé.'}
              </p>
              {detail.externalResource && (
                <a
                  href={detail.externalResource.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass({ variant: 'secondary', size: 'sm', block: true })}
                >
                  {detail.externalResource.label}
                  <Icon name="external" size="sm" />
                </a>
              )}
            </div>
          )
        )}

        {detail.outcomes.length > 0 && (
          <section className="mt-6">
            <h3 className="text-sm font-bold">Bạn sẽ học được gì</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {detail.outcomes.map((o) => (
                <li key={o} className="flex gap-2">
                  <span aria-hidden="true" className="text-brand-600">
                    •
                  </span>
                  <span>
                    <InlineMarkdown text={o} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {detail.chapters.length > 0 && (
          <section className="mt-6">
            <h3 className="text-sm font-bold">
              {detail.kind === 'module' ? 'Nội dung chương' : 'Các chương'}
            </h3>
            <ol className="mt-2 space-y-3">
              {detail.chapters.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={c.href}
                    className="flex items-baseline justify-between gap-2 text-sm font-semibold hover:text-brand-700"
                  >
                    <span>
                      {c.position}. {c.title}
                    </span>
                    <span className="muted shrink-0 text-xs font-normal">
                      {detail.status ? `${c.done}/${c.total}` : `${c.total} bài`}
                    </span>
                  </Link>
                  <ul className="mt-1 space-y-0.5 border-l border-[var(--border)] pl-3">
                    {c.items.map((i) => (
                      <li key={`${i.kind}-${i.id}`} className="text-sm">
                        <Link href={i.href} className="flex gap-1.5 hover:underline">
                          <span
                            aria-hidden="true"
                            className={`w-4 shrink-0 ${i.done ? 'text-emerald-700 dark:text-emerald-300' : 'muted'}`}
                          >
                            {i.done ? '✓' : i.kind === 'exercise' ? '✎' : '·'}
                          </span>
                          <span className="min-w-0">
                            {i.title}
                            {i.statusText && (
                              <span className="muted text-xs"> · {i.statusText}</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
        )}

        {detail.relations.length > 0 && (
          <section className="mt-6">
            <h3 className="text-sm font-bold">Liên quan trên bản đồ</h3>
            <dl className="mt-2 space-y-2 text-sm">
              {detail.relations.map((r) => (
                <div key={r.label}>
                  <dt className="muted text-xs font-medium">{r.label}</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {r.nodes.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onJump(n.id)}
                        className="rounded-full border border-[var(--border)] px-3 py-1 text-left font-medium hover:border-brand-500 hover:text-brand-700"
                      >
                        {n.title}
                      </button>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {detail.href && (
          <p className="mt-6 text-sm">
            <Link href={detail.href} className="font-semibold text-brand-600 hover:underline">
              {detail.kind === 'module' ? 'Mở chương trong lộ trình' : 'Mở trang lộ trình'} →
            </Link>
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
