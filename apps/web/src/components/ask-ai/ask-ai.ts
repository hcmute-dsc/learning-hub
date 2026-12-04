/**
 * "Hỏi ChatGPT" (learning-hub#327): open a chat assistant in a new tab with a Vietnamese
 * question already filled in, about a code block, selected text or a glossary term.
 *
 * Pure: no window, no React, so the rules are unit-tested (ask-ai.test.ts). Nothing is sent
 * from the hub itself; the browser only opens the provider's URL with `?q=`, and only for
 * text the learner chose to ask about.
 */

/** Providers in one place, so adding one (or switching the default) is one line. */
export const ASK_AI_PROVIDERS = {
  chatgpt: { name: 'ChatGPT', baseUrl: 'https://chatgpt.com/?q=' },
  claude: { name: 'Claude', baseUrl: 'https://claude.ai/new?q=' },
} as const;

export type AskAiProvider = keyof typeof ASK_AI_PROVIDERS;

export const DEFAULT_ASK_AI_PROVIDER: AskAiProvider = 'chatgpt';

/**
 * Long URLs get cut or rejected by browsers and proxies; ~2000 characters is the safe limit
 * the issue asks for, counted after encoding.
 */
export const MAX_ASK_URL_LENGTH = 2000;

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
  return ASK_AI_PROVIDERS[provider].baseUrl + encodeURIComponent(prompt);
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
  if (askUrl(full, provider).length <= maxUrlLength) return full;

  // Encoded length only grows with the prefix, so binary-search the longest prefix that fits.
  // Array.from splits by code point, so an emoji or a Vietnamese letter is never cut in half.
  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const prompt = compose(request.kind, context, chars.slice(0, mid).join('') + '…', true);
    if (askUrl(prompt, provider).length <= maxUrlLength) low = mid;
    else high = mid - 1;
  }
  return compose(request.kind, context, chars.slice(0, low).join('') + '…', true);
}
