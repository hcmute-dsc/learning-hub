import * as React from 'react';
import { controlClass } from '@/components/ui/form-field';
import { cn } from '@/lib/utils';

/**
 * Text input with the one control look of the design system (`controlClass`, also used
 * by <FormField>), so a shadcn form and an older form look the same. Use it inside
 * <FormField> to get the label, hint and error wired up.
 */
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        controlClass(),
        'min-w-0 placeholder:text-muted-foreground aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
