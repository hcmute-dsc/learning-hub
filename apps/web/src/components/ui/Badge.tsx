import type { ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icon-meanings';
import { badgeClass, type Tone } from './tone';

/**
 * A short status or label ("Hoàn thành", "Quá hạn", "Mentor"). Not clickable; the
 * text says the meaning, the colour only repeats it (WCAG 1.4.1).
 */
export function Badge({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span className={badgeClass(tone)}>
      {icon && <Icon name={icon} size="sm" />}
      {children}
    </span>
  );
}
