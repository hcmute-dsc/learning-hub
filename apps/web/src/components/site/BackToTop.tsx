'use client';

import { useEffect, useState } from 'react';
import { showBackToTop } from './back-to-top';

/**
 * "Lên đầu trang" button for long pages (learning-hub#184), in the bottom-right corner.
 * Scrolls smoothly unless the reader asked for less motion, then moves focus to #main so
 * keyboard and screen reader users continue from the top too.
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      setVisible(showBackToTop(window.scrollY, window.innerHeight));
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  function goTop() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  }

  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={goTop}
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      className="press fixed bottom-4 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-lg shadow-md hover:border-brand-500 sm:bottom-6 sm:right-6"
    >
      <span aria-hidden>↑</span>
    </button>
  );
}
