'use client';

import { useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/Icon';
import {
  ASK_AI_PROVIDERS,
  DEFAULT_ASK_AI_PROVIDER,
  askUrl,
  buildAskPrompt,
  type AskContext,
  type AskKind,
} from './ask-ai';
import { getAskAiEnabled, getServerAskAiEnabled, subscribeAskAiEnabled } from './ask-ai-setting';

const PROVIDER = ASK_AI_PROVIDERS[DEFAULT_ASK_AI_PROVIDER].name;

/** False on the server and until hydration, then the learner's choice (ask-ai-setting.ts). */
export function useAskAiEnabled(): boolean {
  return useSyncExternalStore(subscribeAskAiEnabled, getAskAiEnabled, getServerAskAiEnabled);
}

/**
 * "Hỏi ChatGPT" (learning-hub#327). The text is read on click (`getText`), so a code block
 * sends what the reader sees, and nothing is built or sent before the learner asks. The new
 * tab gets no opener and no referrer (SECURITY §3), so ChatGPT never learns the lesson URL.
 */
export function AskAiButton({
  kind,
  getText,
  context,
  subject,
  className,
}: {
  kind: AskKind;
  getText: () => string;
  context?: AskContext | null;
  /** what is asked about, for screen readers: "đoạn code này", "thuật ngữ commit" */
  subject: string;
  className?: string;
}) {
  const enabled = useAskAiEnabled();
  if (!enabled) return null;

  function ask() {
    const prompt = buildAskPrompt({ kind, text: getText(), context });
    if (prompt === null) return;
    window.open(askUrl(prompt), '_blank', 'noopener,noreferrer');
  }

  return (
    <button
      type="button"
      onClick={ask}
      // Keep a text selection highlighted: a mouse press on a button would clear it.
      onMouseDown={(e) => e.preventDefault()}
      title={`Mở ${PROVIDER} ở tab mới. Nội dung sẽ được gửi tới ${PROVIDER}.`}
      className={className}
    >
      <Icon name="askAi" size="sm" />
      Hỏi {PROVIDER}
      <span className="sr-only">
        {' '}
        về {subject} (mở tab mới, nội dung sẽ được gửi tới {PROVIDER})
      </span>
    </button>
  );
}
