import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_MEANINGS, ICON_NAMES } from './icon-meanings';

describe('icon map', () => {
  it('one icon has one meaning: no lucide icon and no meaning is used twice', () => {
    const lucide = ICON_NAMES.map((n) => ICON_MEANINGS[n].lucide);
    const meanings = ICON_NAMES.map((n) => ICON_MEANINGS[n].meaning);
    expect(new Set(lucide).size).toBe(lucide.length);
    expect(new Set(meanings).size).toBe(meanings.length);
  });

  it('Icon.tsx maps every name to the lucide icon listed in icon-meanings.ts', () => {
    const source = readFileSync(join(__dirname, 'Icon.tsx'), 'utf8');
    const map = source.slice(source.indexOf('const ICONS'));
    const pairs = Object.fromEntries(
      [...map.matchAll(/^\s+(\w+): (\w+),$/gm)].map((m) => [m[1], m[2]]),
    );
    const expected = Object.fromEntries(ICON_NAMES.map((n) => [n, ICON_MEANINGS[n].lucide]));
    expect(pairs).toEqual(expected);
  });
});
