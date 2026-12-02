'use client';

import type { ProblemDetails } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';

/**
 * Shared auto-saving checkbox row for `/settings` (#260). Announces "✓ Đã lưu" in a live
 * status region right next to the toggle label after the API succeeds.
 */
export function SettingToggle({
  checked,
  disabled = false,
  busy,
  saved,
  label,
  description,
  descriptionId,
  onChange,
  problem,
}: {
  checked: boolean;
  disabled?: boolean;
  busy: boolean;
  saved: boolean;
  label: string;
  description: string;
  descriptionId?: string;
  onChange: (next: boolean) => void;
  problem: ProblemDetails | null;
}) {
  const locked = busy || disabled;
  return (
    <div className="mt-4">
      <label
        className={`flex items-start gap-3 ${locked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={locked}
          aria-busy={busy}
          aria-describedby={descriptionId}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 size-4 shrink-0 accent-brand-600"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium">{label}</span>
            <span role="status" aria-live="polite" className="text-xs font-medium text-success">
              {saved && !busy ? '✓ Đã lưu' : ''}
            </span>
          </span>
          <span id={descriptionId} className="muted block text-sm">
            {description}
          </span>
        </span>
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
