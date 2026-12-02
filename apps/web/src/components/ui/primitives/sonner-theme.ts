/**
 * Sonner's theme from <html data-theme> (layout.tsx, /settings): "light" or "dark" when
 * the member pinned one, else "system" so the device decides, like every other style.
 */
export function sonnerTheme(dataTheme: string | undefined): 'light' | 'dark' | 'system' {
  return dataTheme === 'light' || dataTheme === 'dark' ? dataTheme : 'system';
}
