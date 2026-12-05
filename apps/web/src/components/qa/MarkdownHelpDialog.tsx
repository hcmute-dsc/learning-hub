'use client';

import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives/dialog';

/**
 * Short Vietnamese formatting guide opened from "Cách viết" in Q&A forms (#278).
 * Built on the shadcn Dialog: focus trap, Esc to close, focus back on the opener (#287).
 */
export function MarkdownHelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="space-y-4 p-5 text-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Cách viết câu hỏi và đoạn code
          </DialogTitle>
          <DialogDescription className="sr-only">
            Ví dụ cách viết lệnh, đoạn code nhiều dòng, in đậm và danh sách.
          </DialogDescription>
        </DialogHeader>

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

        <DialogFooter>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
