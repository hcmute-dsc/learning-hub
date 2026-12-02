import type { ReactNode } from 'react';
import { cx } from './cx';
import { Icon } from './Icon';
import { ALERT_ICON, alertRole, toneSoftClass, type AlertTone } from './tone';

/**
 * A message box for the result of an action or a state of the page: an error after
 * submit (danger), "Đã lưu" (success), something to check (warning), a note (info).
 * Field errors go under the field (FormField), not here. Write what happened and what
 * to do next, in Vietnamese, without codes or English API titles.
 */
export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={alertRole(tone)}
      className={cx('flex gap-2 rounded-lg border p-3 text-sm', toneSoftClass(tone), className)}
    >
      <Icon name={ALERT_ICON[tone]} size="sm" className="mt-0.5" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-[var(--text)]">{children}</div>}
      </div>
    </div>
  );
}
