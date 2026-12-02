'use client';

import { useEffect, useState, type RefObject } from 'react';

/** True when the content is wider than the box (1px of rounding is not overflow). */
export function overflowsX(scrollWidth: number, clientWidth: number): boolean {
  return scrollWidth - clientWidth > 1;
}

/**
 * Keyboard & screen-reader attributes for a horizontally scrollable container (learning-hub#211):
 * only when it actually overflows does it enter the Tab order, with a named region.
 */
export function scrollRegionProps(
  overflow: boolean,
  label: string,
): { tabIndex?: 0; role?: 'region'; 'aria-label'?: string } {
  return overflow ? { tabIndex: 0, role: 'region', 'aria-label': label } : {};
}

/**
 * Sets `data-overflow` on the element while its content is wider than it, so the CSS
 * scroll hint in globals.css fades only boxes that really scroll (learning-hub#103), and
 * returns the boolean so callers can gate `tabIndex` (learning-hub#211).
 * CSS alone cannot tell: Chrome runs a scroll timeline even on a box with nothing to
 * scroll. Re-checked whenever the box or its content changes size (rotating a phone,
 * fonts loading).
 */
export function useOverflowFlag(ref: RefObject<HTMLElement | null>): boolean {
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const next = overflowsX(box.scrollWidth, box.clientWidth);
      box.toggleAttribute('data-overflow', next);
      setOverflow(next);
    };
    const observer = new ResizeObserver(update);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    update();
    return () => observer.disconnect();
  }, [ref]);

  return overflow;
}
