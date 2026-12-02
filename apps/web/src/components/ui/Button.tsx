import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './button-styles';

interface Look {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
}

/**
 * The one button of the hub (DESIGN-SYSTEM.md). One `primary` per screen; filters and
 * "Hủy" are `secondary`; `danger` only for an action that deletes or removes.
 * `type` defaults to "button", so it never submits a form by accident.
 */
export function Button({
  variant,
  size,
  block,
  className,
  type = 'button',
  ...props
}: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass({ variant, size, block, className })} {...props} />
  );
}

/** A link that looks like a button (it navigates, so it is an <a>, not a <button>). */
export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...props
}: Look & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size, block, className })} {...props} />;
}
