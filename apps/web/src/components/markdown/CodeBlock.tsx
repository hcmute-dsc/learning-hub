'use client';

import { useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { AskAiButton } from '@/components/ask-ai/AskAiButton';
import { useAskAiContext } from '@/components/ask-ai/AskAiScope';
import { scrollRegionProps, useOverflowFlag } from './use-overflow';

/**
 * A code block of a lesson with a "Chép" (copy) button in its top-right corner.
 * The highlighted code itself is still rendered on the server (rehype-highlight);
 * this only wraps it, and copies the plain text the reader sees.
 *
 * Inside lesson, statement or solution content (an AskAiScope) it also gets "Hỏi ChatGPT"
 * (learning-hub#327), which asks about the same plain text.
 */
export function CodeBlock(props: ComponentPropsWithoutRef<'pre'>) {
  const preRef = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const overflow = useOverflowFlag(preRef);
  const askContext = useAskAiContext();
  const readCode = () => preRef.current?.innerText.replace(/\n$/, '') ?? '';

  async function copy() {
    const text = readCode();
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // No clipboard access (old browser, plain http): select the code so Ctrl+C works.
      const selection = window.getSelection();
      if (preRef.current && selection) selection.selectAllChildren(preRef.current);
      setState('failed');
    }
    window.setTimeout(() => setState('idle'), 2000);
  }

  const label = { idle: 'Chép', copied: '✓ Đã chép', failed: 'Bấm Ctrl+C' }[state];
  const buttonClass = `press rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-sans text-xs transition-opacity group-hover/code:opacity-100 hover:border-brand-500 focus-visible:opacity-100 ${
    state === 'idle' ? 'opacity-80 [@media(hover:hover)]:opacity-0' : 'opacity-100'
  }`;
  return (
    <div className="code-block group/code relative">
      <pre ref={preRef} {...scrollRegionProps(overflow, 'Đoạn code')} {...props} />
      <div className="absolute top-2 right-2 flex gap-1.5">
        {askContext && (
          <AskAiButton
            kind="code"
            getText={readCode}
            context={askContext}
            subject="đoạn code này"
            className={`inline-flex items-center gap-1 ${buttonClass}`}
          />
        )}
        <button type="button" onClick={copy} aria-label="Chép đoạn code" className={buttonClass}>
          <span aria-live="polite">{label}</span>
        </button>
      </div>
    </div>
  );
}
