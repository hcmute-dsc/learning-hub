import { detectOs, OS_LIST, type NavigatorHint, type Os } from './os-tabs';

/**
 * The OS tab the visitor picked (learning-hub#181), shared by every OsTabs on the
 * page and remembered in localStorage. Read with useSyncExternalStore:
 *   - on the server and during hydration there is no choice yet (null): all blocks show;
 *   - then: the stored choice, else the OS of the visitor's machine, else 'unknown'.
 * Storage can be blocked (private mode, settings); the choice then lives in memory for
 * this page only.
 */
export const OS_STORAGE_KEY = 'hub.os';

/** Pure: the stored value if it is an OS, else the detected one. Tested in os-tabs.test.ts. */
export function resolveOs(stored: string | null, nav: NavigatorHint | null): Os | null {
  if (stored !== null && (OS_LIST as readonly string[]).includes(stored)) return stored as Os;
  return detectOs(nav);
}

let inMemory: string | null = null;
const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    return window.localStorage.getItem(OS_STORAGE_KEY) ?? inMemory;
  } catch {
    return inMemory;
  }
}

/** 'unknown': JS runs but the OS could not be told; OsTabs then opens the first tab. */
export function getOsChoice(): Os | 'unknown' {
  return resolveOs(readStored(), navigator) ?? 'unknown';
}

/** No choice on the server: every block shows. */
export function getServerOsChoice(): null {
  return null;
}

export function setOsChoice(os: Os): void {
  inMemory = os;
  try {
    window.localStorage.setItem(OS_STORAGE_KEY, os);
  } catch {
    // Blocked storage: inMemory keeps the choice for this page.
  }
  listeners.forEach((notify) => notify());
}

/** Groups on this page, and pages in other browser tabs (the storage event). */
export function subscribeOsChoice(notify: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === OS_STORAGE_KEY) notify();
  };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', onStorage);
  };
}
