'use client';

import type { ReactNode } from 'react';
import { buttonClass } from '@/components/ui/button-styles';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/primitives/alert-dialog';

/**
 * Confirmation dialog for actions that are hard to undo (DESIGN-SYSTEM.md §7.3, learning-hub#277,
 * learning-hub#287). Built on the shadcn AlertDialog: focus trap, Esc to cancel, focus back on
 * the button that opened it.
 *
 * The confirm button is a plain button, not AlertDialogAction: Radix's Action always closes the
 * dialog, but here the caller decides when to close (`open`, after the request ends).
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Hủy</AlertDialogCancel>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className={buttonClass({ variant: danger ? 'danger' : 'primary' })}
          >
            {busy ? 'Đang xử lý…' : confirmLabel}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
