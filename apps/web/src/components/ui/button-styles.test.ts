import { describe, expect, it } from 'vitest';
import { BUTTON_SIZES, BUTTON_VARIANTS, buttonClass } from './button-styles';

describe('buttonClass', () => {
  it('defaults to a medium primary button on the brand colour', () => {
    const c = buttonClass();
    expect(c).toContain('bg-brand-solid');
    expect(c).toContain('text-white');
    expect(c).toContain('rounded-lg');
    expect(c).toContain('font-semibold');
    expect(c).toContain('disabled:opacity-60');
  });

  it('gives every size a 44px touch target on a phone', () => {
    for (const size of BUTTON_SIZES) {
      expect(buttonClass({ size }).split(' ')).toContain('min-h-11');
    }
  });

  it('keeps the brand colour for primary only, and red for danger only', () => {
    for (const variant of BUTTON_VARIANTS) {
      const c = buttonClass({ variant });
      expect(c.includes('bg-brand-solid')).toBe(variant === 'primary');
      expect(c.includes('bg-danger-solid')).toBe(variant === 'danger');
    }
  });

  it('secondary is outlined, ghost has no border', () => {
    expect(buttonClass({ variant: 'secondary' })).toContain('border-[var(--border)]');
    expect(buttonClass({ variant: 'ghost' })).not.toMatch(/\bborder\b/);
  });

  it('adds block width and extra classes, without empty gaps', () => {
    const c = buttonClass({ block: true, className: 'mt-4' });
    expect(c.endsWith('w-full mt-4')).toBe(true);
    expect(c).not.toContain('  ');
    expect(buttonClass()).not.toContain('w-full');
  });

  it('never uses Tailwind orange', () => {
    for (const variant of BUTTON_VARIANTS) {
      expect(buttonClass({ variant })).not.toContain('orange');
    }
  });
});
