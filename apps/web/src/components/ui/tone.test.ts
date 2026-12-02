import { describe, expect, it } from 'vitest';
import { ALERT_ICON, alertRole, badgeClass, TONES, toneSoftClass } from './tone';

describe('tones', () => {
  it('has the six semantic tones', () => {
    expect(TONES).toEqual(['brand', 'success', 'warning', 'danger', 'info', 'neutral']);
  });

  it('uses the soft background, line and text of the same tone', () => {
    for (const tone of TONES) {
      expect(toneSoftClass(tone).split(' ').sort()).toEqual(
        [`bg-${tone}-soft`, `border-${tone}-line`, `text-${tone}`].sort(),
      );
    }
  });

  it('badges are pills with at least 12px text', () => {
    const c = badgeClass('success');
    expect(c).toContain('rounded-full');
    expect(c).toContain('text-xs');
    expect(c).not.toMatch(/text-\[\d+px\]/);
    expect(c).toContain('text-success');
  });

  it('only an error interrupts the screen reader', () => {
    expect(alertRole('danger')).toBe('alert');
    expect(alertRole('warning')).toBe('status');
    expect(alertRole('success')).toBe('status');
    expect(alertRole('info')).toBe('status');
  });

  it('each alert tone has its own icon', () => {
    const icons = Object.values(ALERT_ICON);
    expect(new Set(icons).size).toBe(icons.length);
  });
});
