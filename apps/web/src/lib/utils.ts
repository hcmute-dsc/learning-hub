import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Join class names and let a later Tailwind class win over an earlier one of the same
 * kind: `cn('px-2', 'px-4')` → "px-4". Used by the shadcn/ui primitives
 * (components/ui/primitives) so a caller's `className` can override their defaults.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
