'use client';

import { useEffect, useState } from 'react';
import type { Me, Theme } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';

const STORAGE_KEY = 'hub-theme';

function currentEffectiveTheme(): 'light' | 'dark' {
  const attr = document.documentElement.dataset.theme;
  if (attr === 'dark' || attr === 'light') return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function writeLocalTheme(next: 'light' | 'dark' | null) {
  try {
    if (next === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Private browsing / disabled storage: still switch for this view.
  }
}

/**
 * Quick light/dark toggle in the top bar (learning-hub#189). Guests and pending accounts
 * persist in localStorage; active members also save via PUT /me/settings so a server-pinned
 * theme never snaps back on reload.
 */
export function ThemeToggle({
  persistToAccount = false,
  theme,
}: {
  persistToAccount?: boolean;
  theme?: Theme;
}) {
  const [dark, setDark] = useState(theme === 'dark');

  useEffect(() => {
    setDark(currentEffectiveTheme() === 'dark');
  }, [theme]);

  async function toggle() {
    const next = currentEffectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setDark(next === 'dark');

    if (persistToAccount) {
      const res = await sendJson<Me>('/me/settings', 'PUT', { theme: next });
      writeLocalTheme(res.ok ? null : next);
      return;
    }
    writeLocalTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title={dark ? 'Giao diện sáng' : 'Giao diện tối'}
      className="press grid min-h-11 min-w-11 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-brand-500 hover:text-[var(--text)] sm:min-h-9 sm:min-w-9"
    >
      <Icon name={dark ? 'themeLight' : 'themeDark'} size="sm" />
    </button>
  );
}
