import type { ReactNode } from 'react';
import { fieldA11y } from './form-field';

type ControlProps = ReturnType<typeof fieldA11y>['control'];

/**
 * Label + control + hint + error, wired for screen readers. The control is a render
 * prop, so any input works:
 *
 *   <FormField id="code" label="Mã đợt" hint="Chữ thường, số và dấu gạch ngang." error={err}>
 *     {(p) => <input {...p} name="code" className={controlClass(!!err)} />}
 *   </FormField>
 *
 * Write the error in Vietnamese and say how to fix it ("Hãy nhập tên hiển thị"), next
 * to the field, not only in an Alert at the bottom of the form.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: (control: ControlProps & { required?: boolean }) => ReactNode;
}) {
  const { hintId, errorId, control } = fieldA11y(id, { hint: !!hint, error: !!error });
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {required && <span className="muted font-normal"> (bắt buộc)</span>}
      </label>
      {children(required ? { ...control, required: true } : control)}
      {hint && (
        <p id={hintId} className="muted text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
