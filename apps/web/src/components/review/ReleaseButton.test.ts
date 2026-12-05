import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { ReleaseButton } from './ReleaseButton';

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTs(full));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

describe('ReleaseButton & no window.confirm (#277)', () => {
  it('renders a Vietnamese ConfirmDialog instead of window.confirm and does not call fetch on render', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const html = renderToStaticMarkup(createElement(ReleaseButton, { reviewId: 'rev-1' }));
    expect(html).toContain('Bỏ nhận');
    // shadcn AlertDialog renders its content only when open (portal), so the title is not in SSR
    expect(html).not.toContain('Bỏ nhận review này?');
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('keeps apps/web/src free of window.confirm calls', () => {
    const srcRoot = resolve(__dirname, '../..');
    const hits = walkTs(srcRoot).filter((f) => readFileSync(f, 'utf8').includes('window.confirm'));
    expect(hits).toEqual([]);
  });
});
