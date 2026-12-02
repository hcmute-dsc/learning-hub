import { cx } from './cx';

/** Ids of a field's hint and error, and the `aria-*` its control needs (WCAG 3.3.1, 1.3.1). */
export function fieldA11y(
  id: string,
  { hint, error }: { hint?: boolean; error?: boolean },
): {
  hintId: string;
  errorId: string;
  control: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true };
} {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  // Error first: a screen reader reads what is wrong before the general hint.
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ');
  return {
    hintId,
    errorId,
    control: {
      id,
      ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      ...(error ? { 'aria-invalid': true as const } : {}),
    },
  };
}

/**
 * Text input, select and textarea look. Red border when invalid; the focus ring comes
 * from the global :focus-visible outline. min-h-11 = 44px touch target on a phone.
 */
export function controlClass(invalid = false): string {
  return cx(
    'min-h-11 w-full rounded-lg border bg-[var(--surface)] px-3 py-2 text-sm sm:min-h-10',
    invalid ? 'border-danger' : 'border-[var(--border)] focus:border-brand-500',
  );
}
