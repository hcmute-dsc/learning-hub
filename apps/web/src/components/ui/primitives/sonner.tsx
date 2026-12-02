'use client';

import * as React from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { Icon } from '@/components/ui/Icon';
import { sonnerTheme } from './sonner-theme';

/** <html data-theme>, kept in sync when /settings or /admin/ui changes it. */
function useDataTheme(): string | undefined {
  const [theme, setTheme] = React.useState<string | undefined>(undefined);
  React.useEffect(() => {
    const root = document.documentElement;
    const read = () => setTheme(root.dataset.theme);
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

/**
 * Toast host, mounted once in the root layout. Show a toast with `toast.success(...)`
 * from "sonner". Icons are the design system's, so "done" or "error" looks the same
 * as in an <Alert>.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useDataTheme();

  return (
    <Sonner
      theme={sonnerTheme(theme)}
      className="toaster"
      icons={{
        success: <Icon name="done" className="size-4 text-success" />,
        info: <Icon name="info" className="size-4 text-info" />,
        warning: <Icon name="warning" className="size-4 text-warning" />,
        error: <Icon name="error" className="size-4 text-danger" />,
        loading: <Icon name="loading" className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
