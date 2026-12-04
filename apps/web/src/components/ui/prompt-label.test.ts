import { describe, expect, it } from 'vitest';
import { crumbGlyph, PROMPT_SYMBOLS, promptLabelClass, promptLine } from './prompt-label';

describe('prompt labels', () => {
  it('uses the mono font and wraps long titles', () => {
    expect(promptLabelClass()).toContain('font-mono');
    expect(promptLabelClass()).toContain('break-words');
  });

  it('starts a trail at the home folder, then uses slashes', () => {
    expect(crumbGlyph(0)).toBe('~/');
    expect(crumbGlyph(1)).toBe('/');
    expect(crumbGlyph(5)).toBe('/');
  });

  it('shows a trail as one terminal line', () => {
    expect(promptLine(['Lộ trình', 'SQL trung cấp', 'Truy vấn con'])).toBe(
      '~/Lộ trình/SQL trung cấp/Truy vấn con $',
    );
    expect(promptLine(['Lộ trình'], '>')).toBe('~/Lộ trình >');
  });

  it('every glyph is a known prompt symbol', () => {
    for (let i = 0; i < 3; i++) expect(PROMPT_SYMBOLS).toContain(crumbGlyph(i));
  });
});
