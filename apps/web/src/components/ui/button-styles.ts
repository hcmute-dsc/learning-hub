import { cx } from './cx';

export const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'danger'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];
export const BUTTON_SIZES = ['sm', 'md'] as const;
export type ButtonSize = (typeof BUTTON_SIZES)[number];

/**
 * Same shape for every button: rounded-lg, semibold, dimmed when disabled. `press`
 * (globals.css) is the only motion: a short press-in, off with reduced motion.
 */
const BASE =
  'press inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60';

/** Filter buttons ("Lọc") are always `secondary`: the page's main action stays primary. */
const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-brand-solid text-white shadow-sm hover:bg-brand-solid-hover',
  secondary:
    'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-brand-500 hover:text-brand',
  ghost: 'text-[var(--text)] hover:bg-neutral-soft',
  danger: 'bg-danger-solid text-white shadow-sm hover:bg-danger-solid-hover',
};

/**
 * Touch target: 44px tall on a phone (min-h-11, WCAG 2.5.8 asks 24px, Apple/Google 44–48),
 * compact from `sm` where a mouse is likely. Mobile first, like tab-strip.ts.
 */
const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-sm sm:min-h-8',
  md: 'min-h-11 px-4 text-sm sm:min-h-10',
};

export function buttonClass({
  variant = 'primary',
  size = 'md',
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** full width (a form's only button on a phone) */
  block?: boolean;
  className?: string;
} = {}): string {
  return cx(BASE, VARIANT[variant], SIZE[size], block && 'w-full', className);
}
