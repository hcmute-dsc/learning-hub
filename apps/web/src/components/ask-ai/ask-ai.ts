/**
 * "Hỏi AI" (learning-hub#327): open ChatGPT, Claude or Gemini in a new tab with a Vietnamese
 * question about a code block, selected text or a glossary term.
 *
 * Pure: no window, no React, so the rules are unit-tested (ask-ai.test.ts). Nothing is sent
 * from the hub itself; the browser only opens the provider's page, and only for text the
 * learner chose to ask about.
 */

/**
 * Providers in one place, so adding one is one entry. `prefill: true` means the question goes
 * in the URL (`?q=`). Gemini has no documented prefill parameter, so its question is copied to
 * the clipboard and the learner pastes it (AskAiButton shows a notice).
 */
export const ASK_AI_PROVIDERS = {
  chatgpt: { name: 'ChatGPT', baseUrl: 'https://chatgpt.com/?q=', prefill: true },
  claude: { name: 'Claude', baseUrl: 'https://claude.ai/new?q=', prefill: true },
  gemini: { name: 'Gemini', baseUrl: 'https://gemini.google.com/app', prefill: false },
} as const;

export type AskAiProvider = keyof typeof ASK_AI_PROVIDERS;

export const ASK_AI_PROVIDER_IDS = Object.keys(ASK_AI_PROVIDERS) as AskAiProvider[];

export const DEFAULT_ASK_AI_PROVIDER: AskAiProvider = 'chatgpt';

/** Pure: the stored choice if it is still a known provider, else the default. */
export function parseAskAiProvider(stored: string | null): AskAiProvider {
  return stored !== null && Object.hasOwn(ASK_AI_PROVIDERS, stored)
    ? (stored as AskAiProvider)
    : DEFAULT_ASK_AI_PROVIDER;
}

/** Menu order: the learner's last choice first, then the rest in their usual order. */
export function providersInOrder(last: AskAiProvider): AskAiProvider[] {
  return [last, ...ASK_AI_PROVIDER_IDS.filter((id) => id !== last)];
}

/**
 * Long URLs get cut or rejected by browsers and proxies; ~2000 characters is the safe limit
 * the issue asks for, counted after encoding.
 */
export const MAX_ASK_URL_LENGTH = 2000;

/** Cap for a pasted question (Gemini), so a huge selection does not flood the chat box. */
export const MAX_PASTE_LENGTH = 8000;

export const TRUNCATED_NOTE = '(Nội dung đã được cắt bớt vì quá dài.)';

export type AskKind = 'code' | 'selection' | 'term';

/** Where the learner is: shown to the assistant so the answer fits the track. */
export type AskContext = { trackTitle?: string | null; pageTitle?: string | null };

export type AskRequest = { kind: AskKind; text: string; context?: AskContext | null };

const INTRO: Record<AskKind, string> = {
  code: 'Giải thích giúp mình đoạn code sau bằng tiếng Việt dễ hiểu: nó làm gì, từng phần nghĩa là gì.',
  selection: 'Giải thích giúp mình đoạn sau bằng tiếng Việt dễ hiểu, kèm ví dụ ngắn nếu cần.',
  term: 'Giải thích giúp mình thuật ngữ sau bằng tiếng Việt dễ hiểu, kèm một ví dụ.',
};

function contextLine(context: AskContext | null | undefined): string | null {
  const parts: string[] = [];
  const track = context?.trackTitle?.trim();
  const page = context?.pageTitle?.trim();
  if (track) parts.push(`lộ trình “${track}”`);
  if (page) parts.push(`bài “${page}”`);
  return parts.length > 0 ? `Mình đang học ${parts.join(', ')} trên Learning Hub.` : null;
}

function compose(kind: AskKind, context: string | null, body: string, cut: boolean): string {
  const block = kind === 'code' ? '```\n' + body + '\n```' : `“${body}”`;
  const lines = [INTRO[kind]];
  if (context) lines.push(context);
  lines.push(block);
  if (cut) lines.push(TRUNCATED_NOTE);
  return lines.join('\n\n');
}

export function askUrl(prompt: string, provider: AskAiProvider = DEFAULT_ASK_AI_PROVIDER): string {
  const p = ASK_AI_PROVIDERS[provider];
  return p.prefill ? p.baseUrl + encodeURIComponent(prompt) : p.baseUrl;
}

/** Long text only needs cutting when it travels in the URL; a pasted question can be long. */
function fits(prompt: string, provider: AskAiProvider, maxUrlLength: number): boolean {
  return ASK_AI_PROVIDERS[provider].prefill
    ? askUrl(prompt, provider).length <= maxUrlLength
    : prompt.length <= MAX_PASTE_LENGTH;
}

/**
 * The question for a request, or null when there is nothing to ask about. When the URL would
 * be longer than `maxUrlLength`, the learner's text is cut (never the intro or the context)
 * and the question says so, so the assistant does not answer about a half line as if whole.
 */
export function buildAskPrompt(
  request: AskRequest,
  provider: AskAiProvider = DEFAULT_ASK_AI_PROVIDER,
  maxUrlLength: number = MAX_ASK_URL_LENGTH,
): string | null {
  const text = request.kind === 'code' ? request.text.replace(/\s+$/, '') : request.text.trim();
  if (text.trim() === '') return null;
  const context = contextLine(request.context);
  const full = compose(request.kind, context, text, false);
  if (fits(full, provider, maxUrlLength)) return full;

  // Length only grows with the prefix, so binary-search the longest prefix that fits.
  // Array.from splits by code point, so an emoji or a Vietnamese letter is never cut in half.
  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const prompt = compose(request.kind, context, chars.slice(0, mid).join('') + '…', true);
    if (fits(prompt, provider, maxUrlLength)) low = mid;
    else high = mid - 1;
  }
  return compose(request.kind, context, chars.slice(0, low).join('') + '…', true);
}
