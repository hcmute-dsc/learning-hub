/**
 * When the "Lên đầu trang" button shows (learning-hub#184): only once the reader has
 * scrolled past about one and a half screens, so short pages never show it.
 * Pure function: tested in back-to-top.test.ts.
 */
export function showBackToTop(scrollY: number, viewportHeight: number): boolean {
  if (viewportHeight <= 0) return false;
  return scrollY > viewportHeight * 1.5;
}
