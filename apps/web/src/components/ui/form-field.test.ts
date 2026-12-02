import { describe, expect, it } from 'vitest';
import { controlClass, fieldA11y } from './form-field';

describe('fieldA11y', () => {
  it('a plain field only gets its id', () => {
    expect(fieldA11y('name', {}).control).toEqual({ id: 'name' });
  });

  it('a hint describes the control', () => {
    const f = fieldA11y('code', { hint: true });
    expect(f.hintId).toBe('code-hint');
    expect(f.control).toEqual({ id: 'code', 'aria-describedby': 'code-hint' });
  });

  it('an error marks the control invalid and is read before the hint', () => {
    const f = fieldA11y('code', { hint: true, error: true });
    expect(f.control).toEqual({
      id: 'code',
      'aria-describedby': 'code-error code-hint',
      'aria-invalid': true,
    });
  });
});

describe('controlClass', () => {
  it('uses .field with 44px mobile target, high-contrast border, and red border only when invalid', () => {
    expect(controlClass()).toContain('field');
    expect(controlClass()).toContain('min-h-11');
    expect(controlClass()).not.toContain('border-[var(--border)]');
    expect(controlClass()).not.toContain('text-sm');
    expect(controlClass()).not.toContain('border-danger');
    expect(controlClass(true)).toContain('border-danger');
  });
});
