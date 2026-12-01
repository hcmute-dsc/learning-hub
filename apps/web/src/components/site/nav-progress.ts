/**
 * When the top loading bar should start (learning-hub#177). Server pages can take a few
 * seconds when the API is slow, and without feedback a click looks like it did nothing.
 * We cannot use a route-level loading.tsx: it would also show on router.refresh() after a
 * button calls the API, hiding the page the member is working on.
 * Pure function: tested in nav-progress.test.ts.
 */

export interface LinkClick {
  /** The anchor's resolved href (`anchor.href`), or null when the click was not on a link */
  href: string | null;
  /** The anchor's `target` attribute */
  target: string | null;
  /** True when the anchor has a `download` attribute */
  download: boolean;
  /** MouseEvent.button: 0 is the main button */
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** True when another handler already called preventDefault() */
  defaultPrevented: boolean;
}

/**
 * True when a click will make Next.js load another page of this site in the same tab:
 * a plain left click on a same-origin link whose path or query differs from the current
 * page. Clicks that open a new tab, download a file, leave the site or only change the
 * #hash return false, because no page load follows them.
 */
export function startsPageLoad(click: LinkClick, current: URL): boolean {
  if (!click.href || click.defaultPrevented || click.download) return false;
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) {
    return false;
  }
  if (click.target && click.target !== '_self') return false;

  let next: URL;
  try {
    next = new URL(click.href, current);
  } catch {
    return false;
  }
  if (next.origin !== current.origin) return false;
  // API routes (zip downloads, files) are not pages: the browser downloads them.
  if (next.pathname.startsWith('/api/')) return false;
  return next.pathname !== current.pathname || next.search !== current.search;
}
