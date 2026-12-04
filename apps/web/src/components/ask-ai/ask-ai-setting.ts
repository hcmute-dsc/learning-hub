/**
 * Whether the "Hỏi AI" buttons show (learning-hub#327), switched in Cài đặt, and which
 * assistant the learner picked last (listed first in the menu next time).
 *
 * Kept in localStorage like the OS tab choice (markdown/os-choice.ts), not on the account:
 * it only hides buttons on this device, needs no API, migration or Me field, and a learner who
 * cannot use an AI assistant on a lab PC may still want it on their phone. Read with
 * useSyncExternalStore; on the server there is no value yet, so the buttons appear after
 * hydration and never flash for someone who turned them off.
 */
export const ASK_AI_STORAGE_KEY = 'hub.askAi';

/** Pure: on unless the learner turned it off. */
export function parseAskAiEnabled(stored: string | null): boolean {
  return stored !== 'off';
}

let inMemory: string | null = null;
const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    return window.localStorage.getItem(ASK_AI_STORAGE_KEY) ?? inMemory;
  } catch {
    return inMemory;
  }
}

export function getAskAiEnabled(): boolean {
  return parseAskAiEnabled(readStored());
}

export function getServerAskAiEnabled(): boolean {
  return false;
}

export function setAskAiEnabled(enabled: boolean): void {
  inMemory = enabled ? 'on' : 'off';
  try {
    window.localStorage.setItem(ASK_AI_STORAGE_KEY, inMemory);
  } catch {
    // Blocked storage (private mode): inMemory keeps the choice for this page.
  }
  listeners.forEach((notify) => notify());
}

/** Buttons on this page, and pages in other browser tabs (the storage event). */
export function subscribeAskAiEnabled(notify: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === ASK_AI_STORAGE_KEY || e.key === ASK_AI_PROVIDER_KEY) notify();
  };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', onStorage);
  };
}

/** The learner's last assistant (ChatGPT, Claude, Gemini), on this device. */
export const ASK_AI_PROVIDER_KEY = 'hub.askAi.provider';

let providerInMemory: string | null = null;

export function getAskAiProviderStored(): string | null {
  try {
    return window.localStorage.getItem(ASK_AI_PROVIDER_KEY) ?? providerInMemory;
  } catch {
    return providerInMemory;
  }
}

export function getServerAskAiProviderStored(): string | null {
  return null;
}

export function setAskAiProviderStored(provider: string): void {
  providerInMemory = provider;
  try {
    window.localStorage.setItem(ASK_AI_PROVIDER_KEY, provider);
  } catch {
    // Blocked storage: providerInMemory keeps the choice for this page.
  }
  listeners.forEach((notify) => notify());
}
