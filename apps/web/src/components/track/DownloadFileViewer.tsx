'use client';

import { useRef, useState } from 'react';

const BUTTON =
  'press rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium hover:border-brand-500';

/**
 * One file of a track's downloads (learning-hub#170): its text in monospace with "Chép"
 * (copy) and "Tải file" (download) buttons. `text` is null for a file that is not UTF-8
 * text (a UTF-16 CSV): it can only be downloaded, byte for byte.
 */
export function DownloadFileViewer({
  path,
  sizeLabel,
  text,
  downloadUrl,
}: {
  path: string;
  sizeLabel: string;
  text: string | null;
  downloadUrl: string;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function copy() {
    if (text === null) return;
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // No clipboard access (old browser, plain http): select the text so Ctrl+C works.
      const selection = window.getSelection();
      if (preRef.current && selection) selection.selectAllChildren(preRef.current);
      setState('failed');
    }
    window.setTimeout(() => setState('idle'), 2000);
  }

  return (
    <section className="surface overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-sm font-semibold">{path}</p>
          <p className="muted text-xs">{sizeLabel}</p>
        </div>
        <div className="flex gap-2">
          {text !== null && (
            <button type="button" onClick={copy} className={BUTTON}>
              <span aria-live="polite">
                {{ idle: 'Chép', copied: '✓ Đã chép', failed: 'Bấm Ctrl+C' }[state]}
              </span>
            </button>
          )}
          <a href={downloadUrl} download className={BUTTON}>
            Tải file
          </a>
        </div>
      </div>
      {text === null ? (
        <p className="muted px-4 py-6 text-sm">
          File này không phải văn bản UTF-8 (ví dụ CSV mã hoá UTF-16), nên không xem trước được. Bấm
          “Tải file” để lấy nguyên file.
        </p>
      ) : (
        <pre
          ref={preRef}
          tabIndex={0}
          className="max-h-[70vh] overflow-auto bg-[var(--code-bg)] p-4 font-mono text-sm leading-relaxed"
        >
          {text}
        </pre>
      )}
    </section>
  );
}
