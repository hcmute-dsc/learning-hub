'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/Button';

/**
 * Short Vietnamese formatting guide opened from "Cách viết" in Q&A forms (#278).
 * Uses native <dialog> for focus trap, Esc dismissal and backdrop.
 */
export function MarkdownHelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="surface m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl p-0 text-[var(--text)] shadow-xl backdrop:bg-black/40"
    >
      <div className="space-y-4 p-5 text-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-base font-semibold">
            Cách viết câu hỏi và đoạn code
          </h2>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>

        <dl className="space-y-3">
          <div>
            <dt className="font-medium">Lệnh ngắn trong dòng</dt>
            <dd className="mt-1 rounded-lg bg-[var(--surface-subtle)] px-3 py-2 font-mono text-xs">
              Dùng lệnh `git status` để kiểm tra.
            </dd>
          </div>
          <div>
            <dt className="font-medium">Đoạn code nhiều dòng</dt>
            <dd className="mt-1 rounded-lg bg-[var(--surface-subtle)] px-3 py-2 font-mono text-xs whitespace-pre">
              {'```sql\nSELECT * FROM users;\n```'}
            </dd>
          </div>
          <div>
            <dt className="font-medium">In đậm và danh sách</dt>
            <dd className="mt-1 rounded-lg bg-[var(--surface-subtle)] px-3 py-2 font-mono text-xs whitespace-pre">
              {'**Bước đã thử:**\n- Chạy lại container\n- Kiểm tra cổng 5432'}
            </dd>
          </div>
        </dl>
      </div>
    </dialog>
  );
}
