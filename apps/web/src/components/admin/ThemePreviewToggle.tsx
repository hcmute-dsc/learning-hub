'use client';

import { useEffect, useRef, useState } from 'react';
import { cx } from '@/components/ui/cx';

type Preview = 'saved' | 'light' | 'dark';

const CHOICES: { value: Preview; label: string }[] = [
  { value: 'saved', label: 'Theo cài đặt' },
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
];

/**
 * /admin/ui: switch <html data-theme> to look at every token and component in the
 * light and the dark theme. Only for this visit: nothing is saved, and leaving the page
 * puts the member's own theme back.
 */
export function ThemePreviewToggle() {
  const [preview, setPreview] = useState<Preview>('saved');
  const saved = useRef<string | undefined>(undefined);

  useEffect(() => {
    const root = document.documentElement;
    saved.current = root.dataset.theme;
    return () => restore(root, saved.current);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (preview === 'saved') restore(root, saved.current);
    else root.dataset.theme = preview;
  }, [preview]);

  return (
    <div role="group" aria-label="Xem theme" className="flex flex-wrap gap-2">
      {CHOICES.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={preview === c.value}
          onClick={() => setPreview(c.value)}
          className={cx(
            'press min-h-11 rounded-lg border px-3 text-sm font-semibold sm:min-h-8',
            preview === c.value
              ? 'border-brand-line bg-brand-soft text-brand'
              : 'border-[var(--border)] hover:border-brand-500',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

function restore(root: HTMLElement, theme: string | undefined) {
  if (theme) root.dataset.theme = theme;
  else delete root.dataset.theme;
}
