import { describe, expect, it } from 'vitest';
import { learnLayoutClasses } from './learn-layout';

describe('learnLayoutClasses', () => {
  it('keeps the lesson layout: outline from lg beside a 60rem column', () => {
    const c = learnLayoutClasses();
    expect(c.root).toContain('lg:grid-cols-[17rem_minmax(0,60rem)]');
    expect(c.aside).toBe('hidden lg:block');
    expect(c.outlineDisclosure).toBe('lg:hidden');
  });

  // #319: at lg the exercise page needs the width for statement + work area.
  it('moves the outline to xl on the exercise workspace and lets the column grow', () => {
    const c = learnLayoutClasses('workspace');
    expect(c.root).toContain('xl:grid-cols-[17rem_minmax(0,1fr)]');
    expect(c.root).not.toMatch(/(^|\s)lg:/);
    expect(c.aside).toBe('hidden xl:block');
    expect(c.outlineDisclosure).toBe('xl:hidden');
  });

  it('shows exactly one outline at every width: the disclosure hides where the aside shows', () => {
    for (const variant of ['reading', 'workspace'] as const) {
      const c = learnLayoutClasses(variant);
      const shownFrom = c.aside.match(/(\w+):block/)?.[1];
      expect(c.outlineDisclosure).toBe(`${shownFrom}:hidden`);
    }
  });
});
