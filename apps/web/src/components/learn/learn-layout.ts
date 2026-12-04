/**
 * Breakpoint classes for LearnLayout (#254, #319). Kept as full literal strings so Tailwind
 * finds them when it scans the source.
 *
 * - `reading` (lessons): track outline from lg beside one centered column of at most 60rem.
 * - `workspace` (exercises, #319): the main column splits into statement and work area from
 *   lg, which needs the whole width there, so the track outline moves to xl. Below xl the
 *   page keeps its "Mục lục lộ trình" disclosure instead.
 */
export type LearnLayoutVariant = 'reading' | 'workspace';

export type LearnLayoutClasses = {
  /** Grid of outline + main column. */
  root: string;
  /** The outline aside: hidden until the outline breakpoint. */
  aside: string;
  /** The in-page outline disclosure, shown only while the aside is hidden. */
  outlineDisclosure: string;
};

const CLASSES: Record<LearnLayoutVariant, LearnLayoutClasses> = {
  reading: {
    root: 'page-wide lg:grid lg:grid-cols-[17rem_minmax(0,60rem)] lg:justify-center lg:gap-10',
    aside: 'hidden lg:block',
    outlineDisclosure: 'lg:hidden',
  },
  workspace: {
    root: 'page-wide xl:grid xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-10',
    aside: 'hidden xl:block',
    outlineDisclosure: 'xl:hidden',
  },
};

export function learnLayoutClasses(variant: LearnLayoutVariant = 'reading'): LearnLayoutClasses {
  return CLASSES[variant];
}
