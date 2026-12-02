import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB_SRC = path.resolve(import.meta.dirname, '..');
const GLOBALS_CSS = readFileSync(path.join(WEB_SRC, 'app/globals.css'), 'utf8');

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const s = parseInt(clean.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function walkFiles(dir: string, suffix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, suffix));
    else if (entry.name.endsWith(suffix)) out.push(full);
  }
  return out;
}

describe('globals.css WCAG & motion guarantees (#262, #264, #273, #282)', () => {
  it('defines --input-border with ≥ 3:1 contrast in both themes (#262)', () => {
    const matches = [...GLOBALS_CSS.matchAll(/--input-border:\s*(#[0-9a-f]{6})/gi)].map(
      (m) => m[1],
    );
    expect(matches).toHaveLength(2);
    const [light, dark] = matches;
    expect(contrastRatio(light, '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light, '#f7f8fb')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light, '#f8fafc')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark, '#161b22')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark, '#0d1117')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark, '#1b222d')).toBeGreaterThanOrEqual(3);
  });

  it('colours inline code with ≥ 4.5:1 on its background in both themes (#305)', () => {
    const token = (name: string) =>
      [...GLOBALS_CSS.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'gi'))].map((m) => m[1]);
    const [fgLight, fgDark] = token('code-fg');
    const [bgLight, bgDark] = token('code-bg');
    expect(token('code-fg')).toHaveLength(2);
    expect(contrastRatio(fgLight, bgLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(fgDark, bgDark)).toBeGreaterThanOrEqual(4.5);
    expect(GLOBALS_CSS).toMatch(/\.inline-code\s*\{[^}]*color:\s*var\(--code-fg\)/s);
  });

  it('defines .field at 1rem on mobile so iOS Safari does not auto-zoom (#264)', () => {
    expect(GLOBALS_CSS).toMatch(/\.field\s*\{[^}]*border:\s*1px solid var\(--input-border\)/s);
    expect(GLOBALS_CSS).toMatch(/\.field\s*\{[^}]*font-size:\s*1rem/s);
  });

  it('disables animations on pseudo-elements under prefers-reduced-motion (#282)', () => {
    const reduced = GLOBALS_CSS.match(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\}/,
    )?.[1];
    expect(reduced).toBeDefined();
    expect(reduced).toContain('*::before');
    expect(reduced).toContain('*::after');
    expect(reduced).toContain('animation: none !important');
    expect(reduced).toContain('transition: none !important');
  });

  it('does not apply staggered motion-fade-up to primary page.tsx content (#273)', () => {
    const pages = walkFiles(path.join(WEB_SRC, 'app'), 'page.tsx');
    const offenders = pages
      .filter((f) => readFileSync(f, 'utf8').includes('motion-fade-up'))
      .map((f) => path.relative(WEB_SRC, f));
    expect(offenders).toEqual([]);

    const progressBar = readFileSync(
      path.join(WEB_SRC, 'components/learn/ProgressBar.tsx'),
      'utf8',
    );
    expect(progressBar).not.toContain('motion-grow-x');
  });
});
