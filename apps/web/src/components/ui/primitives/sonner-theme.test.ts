import { describe, expect, it } from 'vitest';
import { sonnerTheme } from './sonner-theme';

describe('sonnerTheme', () => {
  it('follows a pinned theme', () => {
    expect(sonnerTheme('dark')).toBe('dark');
    expect(sonnerTheme('light')).toBe('light');
  });

  it('lets the device decide when nothing is pinned or the value is unknown', () => {
    expect(sonnerTheme(undefined)).toBe('system');
    expect(sonnerTheme('sepia')).toBe('system');
  });
});
