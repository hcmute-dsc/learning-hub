/**
 * Keyboard skip link (WCAG 2.4.1 / 2.4.7 / 2.4.11, learning-hub#263).
 * Fixed at z-50 on focus so the sticky header (z-20) never obscures it.
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:border focus:border-[var(--border)] focus:bg-[var(--surface)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--text)] focus:shadow-md"
    >
      Bỏ qua tới nội dung
    </a>
  );
}
