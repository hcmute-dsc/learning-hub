import type { IconName } from './icon-meanings';

/**
 * The semantic colours (globals.css, DESIGN-SYSTEM.md). Pick by meaning:
 * brand = main action / selected / in progress, success = done, warning = needs
 * attention, danger = error or destructive, info = news, neutral = labels.
 */
export const TONES = ['brand', 'success', 'warning', 'danger', 'info', 'neutral'] as const;
export type Tone = (typeof TONES)[number];

/** Tinted background + border + text of a tone. Full class names, so Tailwind finds them. */
const SOFT: Record<Tone, string> = {
  brand: 'border-brand-line bg-brand-soft text-brand',
  success: 'border-success-line bg-success-soft text-success',
  warning: 'border-warning-line bg-warning-soft text-warning',
  danger: 'border-danger-line bg-danger-soft text-danger',
  info: 'border-info-line bg-info-soft text-info',
  neutral: 'border-neutral-line bg-neutral-soft text-neutral',
};

export function toneSoftClass(tone: Tone): string {
  return SOFT[tone];
}

/** Classes of a <Badge>: a small pill, text-xs at least (no 10px text). */
export function badgeClass(tone: Tone): string {
  return `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${SOFT[tone]}`;
}

export type AlertTone = Exclude<Tone, 'brand' | 'neutral'>;

/** The fixed icon of each alert tone, so "warning" always looks the same. */
export const ALERT_ICON: Record<AlertTone, IconName> = {
  info: 'info',
  success: 'done',
  warning: 'warning',
  danger: 'error',
};

/**
 * An error interrupts the screen reader (`alert`); the other tones wait their turn
 * (`status`, a polite live region). WCAG 4.1.3 Status Messages.
 */
export function alertRole(tone: AlertTone): 'alert' | 'status' {
  return tone === 'danger' ? 'alert' : 'status';
}
