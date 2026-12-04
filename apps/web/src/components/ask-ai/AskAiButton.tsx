'use client';

import { useRef, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Icon } from '@/components/ui/Icon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/primitives/dropdown-menu';
import {
  ASK_AI_PROVIDERS,
  askUrl,
  buildAskPrompt,
  parseAskAiProvider,
  providersInOrder,
  type AskAiProvider,
  type AskContext,
  type AskKind,
} from './ask-ai';
import {
  getAskAiEnabled,
  getAskAiProviderStored,
  getServerAskAiEnabled,
  getServerAskAiProviderStored,
  setAskAiProviderStored,
  subscribeAskAiEnabled,
} from './ask-ai-setting';

/** False on the server and until hydration, then the learner's choice (ask-ai-setting.ts). */
export function useAskAiEnabled(): boolean {
  return useSyncExternalStore(subscribeAskAiEnabled, getAskAiEnabled, getServerAskAiEnabled);
}

/** The assistant the learner picked last on this device, listed first in the menu. */
export function useLastAskAiProvider(): AskAiProvider {
  const stored = useSyncExternalStore(
    subscribeAskAiEnabled,
    getAskAiProviderStored,
    getServerAskAiProviderStored,
  );
  return parseAskAiProvider(stored);
}

/**
 * Opens the chosen assistant with the question. Runs inside the click, so the new tab is not
 * blocked as a pop-up. The tab gets no opener and no referrer (SECURITY §3), so the assistant
 * never learns the lesson URL. Gemini has no prefill URL: the question goes to the clipboard.
 */
export function askAi(
  provider: AskAiProvider,
  kind: AskKind,
  text: string,
  context?: AskContext | null,
): void {
  const prompt = buildAskPrompt({ kind, text, context }, provider);
  if (prompt === null) return;
  setAskAiProviderStored(provider);
  const { name, prefill } = ASK_AI_PROVIDERS[provider];
  if (!prefill) {
    navigator.clipboard
      .writeText(prompt)
      .then(() => toast.info(`Đã chép câu hỏi. Dán vào ô chat của ${name} (Ctrl+V).`))
      .catch(() => toast.error(`Chưa chép được câu hỏi. Hãy tự chép đoạn cần hỏi sang ${name}.`));
  }
  window.open(askUrl(prompt, provider), '_blank', 'noopener,noreferrer');
}

/**
 * "Hỏi AI" (learning-hub#327): a button that opens a small menu to pick ChatGPT, Claude or
 * Gemini; the last choice is listed first. The text is read when the menu opens (`getText`),
 * so a code block sends what the reader sees and nothing is built before the learner asks.
 */
export function AskAiButton({
  kind,
  getText,
  context,
  subject,
  className,
  onAsked,
}: {
  kind: AskKind;
  getText: () => string;
  context?: AskContext | null;
  /** what is asked about, for screen readers: "đoạn code này", "thuật ngữ commit" */
  subject: string;
  className?: string;
  /** called after a provider was opened, e.g. to close the selection popover */
  onAsked?: () => void;
}) {
  const enabled = useAskAiEnabled();
  const last = useLastAskAiProvider();
  const text = useRef('');
  if (!enabled) return null;

  return (
    <DropdownMenu onOpenChange={(open) => open && (text.current = getText())}>
      <DropdownMenuTrigger
        // Keep a text selection highlighted: a mouse press on a button would clear it.
        onMouseDown={(e) => e.preventDefault()}
        title="Chọn ChatGPT, Claude hoặc Gemini. Nội dung sẽ được gửi tới trợ lý bạn chọn."
        className={className}
      >
        <Icon name="askAi" size="sm" />
        Hỏi AI
        <span className="sr-only"> về {subject} (chọn trợ lý, mở tab mới)</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel className="muted text-xs font-normal">
          Gửi nội dung tới trợ lý, mở tab mới
        </DropdownMenuLabel>
        {providersInOrder(last).map((id) => {
          const { name, prefill } = ASK_AI_PROVIDERS[id];
          return (
            <DropdownMenuItem
              key={id}
              onSelect={() => {
                askAi(id, kind, text.current, context);
                onAsked?.();
              }}
            >
              {name}
              {!prefill && <span className="muted ml-auto text-xs">chép rồi dán</span>}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
