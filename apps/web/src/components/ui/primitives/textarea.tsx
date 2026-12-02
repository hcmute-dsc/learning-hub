import * as React from 'react';
import { controlClass } from '@/components/ui/form-field';
import { cn } from '@/lib/utils';

/** Multi-line text with the same look as <Input> (`controlClass`); grows with its content. */
function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        controlClass(),
        'field-sizing-content min-h-24 placeholder:text-muted-foreground aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
