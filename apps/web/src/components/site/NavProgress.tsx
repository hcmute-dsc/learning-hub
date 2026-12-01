'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { startsPageLoad } from './nav-progress';

/** Hide the bar anyway after this long, in case the navigation was cancelled. */
const GIVE_UP_MS = 30_000;

/**
 * A thin bar at the top of the window while the next page loads (learning-hub#177).
 * It starts on a link click (see startsPageLoad) and ends when the URL changes.
 * It does not use a route-level loading.tsx, so router.refresh() keeps the current page.
 */
export function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);

  // The new page is on screen once the URL has changed.
  useEffect(() => {
    setLoading(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      const starts = startsPageLoad(
        {
          href: anchor?.href ?? null,
          target: anchor?.getAttribute('target') ?? null,
          download: anchor?.hasAttribute('download') ?? false,
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
        },
        new URL(window.location.href),
      );
      if (starts) setLoading(true);
    }
    // Bubble phase, so a handler that cancels the click has already run.
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setLoading(false), GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [loading]);

  if (!loading) return null;
  return (
    <div
      role="progressbar"
      aria-label="Đang tải trang"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-brand-500/20"
    >
      <div className="nav-progress-bar h-full bg-brand-500" />
    </div>
  );
}
