'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Scroll box of the progress graph (learning-hub#316). On a long track the member's
 * current item may sit far below the fold of the box, so on first render the box (only
 * the box, never the page) scrolls to the row marked `aria-current="step"`.
 */
export function ScrollToCurrent({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const current = el?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!el || !current) return;
    // Keep the row about a third down, so the chapter it belongs to stays in view.
    const offset = current.getBoundingClientRect().top - el.getBoundingClientRect().top;
    el.scrollTop += offset - el.clientHeight / 3;
  }, []);

  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}
