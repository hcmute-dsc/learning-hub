'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { buttonClass } from '@/components/ui/button-styles';
import { cx } from '@/components/ui/cx';
import { Icon } from '@/components/ui/Icon';
import { ASK_AI_PROVIDERS, providersInOrder, type AskContext } from './ask-ai';
import { askAi, useAskAiEnabled, useLastAskAiProvider } from './AskAiButton';

const AskAiContext = createContext<AskContext | null>(null);

/**
 * Null outside an AskAiScope: code blocks in member text (Q&A, reports) or a mentor review
 * get no "Hỏi AI" button, only lesson, statement and solution content does (#327).
 */
export function useAskAiContext(): AskContext | null {
  return useContext(AskAiContext);
}

type Picked = { text: string; top: number; left: number };

const GAP = 8;
/** About the popover's width, so it never sticks out of the content on a 375px phone. */
const POPOVER_WIDTH = 300;

/**
 * Marks content learners may ask about (learning-hub#327): code blocks inside get the button,
 * and selecting text inside shows a row of "Hỏi AI" buttons under the selection. It sits
 * right after the content in the DOM, so Tab reaches it after selecting with the keyboard.
 */
export function AskAiScope({
  trackTitle,
  pageTitle,
  className,
  children,
}: AskContext & { className?: string; children: ReactNode }) {
  const enabled = useAskAiEnabled();
  const last = useLastAskAiProvider();
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  // A tap on the popover can clear the selection before the click lands; keep it open then.
  const pressing = useRef(false);
  const [picked, setPicked] = useState<Picked | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const onSelectionChange = () => {
      const root = rootRef.current;
      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? '';
      const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
      const inside =
        root !== null &&
        range !== null &&
        root.contains(range.startContainer) &&
        root.contains(range.endContainer);
      if (!inside || text === '' || selection?.isCollapsed) {
        const keep = pressing.current || popoverRef.current?.contains(document.activeElement);
        if (!keep) setPicked(null);
        return;
      }
      const box = root.getBoundingClientRect();
      const rect = range.getBoundingClientRect();
      // Under the selection (the phone's own copy menu sits above it), inside the content box.
      const left = Math.max(0, Math.min(rect.left - box.left, box.width - POPOVER_WIDTH));
      setPicked({ text, top: rect.bottom - box.top + GAP, left });
    };
    const onPointerUp = () => window.setTimeout(() => (pressing.current = false), 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPicked(null);
    };
    document.addEventListener('selectionchange', onSelectionChange);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled]);

  const context = { trackTitle, pageTitle };
  return (
    <AskAiContext.Provider value={context}>
      <div ref={rootRef} className={cx('relative', className)}>
        {children}
        {enabled && picked && (
          <div
            ref={popoverRef}
            onPointerDown={() => (pressing.current = true)}
            onClickCapture={() => window.setTimeout(() => setPicked(null), 0)}
            className="surface absolute z-20 w-max max-w-[calc(100%-1rem)] rounded-lg p-1.5 shadow-md"
            style={{ top: picked.top, left: picked.left }}
          >
            {/* A row of buttons, not a menu: a click here closes the popover, which would
                unmount an open menu before the learner picks. */}
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Hỏi AI về chữ đã chọn"
            >
              <Icon name="askAi" size="sm" className="mx-1" />
              {providersInOrder(last).map((id) => (
                <button
                  key={id}
                  type="button"
                  // Keep the selection highlighted: a mouse press on a button would clear it.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => askAi(id, 'selection', picked.text, context)}
                  className={buttonClass({ variant: 'secondary', size: 'sm' })}
                >
                  {ASK_AI_PROVIDERS[id].name}
                  <span className="sr-only"> (mở tab mới)</span>
                </button>
              ))}
            </div>
            <p className="muted mt-1 px-1 text-xs">Nội dung sẽ được gửi tới AI bạn chọn.</p>
          </div>
        )}
      </div>
    </AskAiContext.Provider>
  );
}
