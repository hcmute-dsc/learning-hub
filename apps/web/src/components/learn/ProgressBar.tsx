/** Semantic fill tone of the progress bar: `success` once completed, `brand` while in progress (#252). */
export function progressBarTone(percent: number): 'success' | 'brand' {
  return Math.round(percent) >= 100 ? 'success' : 'brand';
}

/**
 * Accessible progress bar: the percentage is also written as text next to it.
 * Turns `success` when 100% completed (DESIGN-SYSTEM.md §6.8).
 */
export function ProgressBar({
  percent,
  label,
  showValue = true,
}: {
  percent: number;
  label: string;
  /** hide the "42%" text when the caller already shows it */
  showValue?: boolean;
}) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const fillClass = progressBarTone(value) === 'success' ? 'bg-success-solid' : 'bg-brand-solid';
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]"
      >
        <div className={`h-full rounded-full ${fillClass}`} style={{ width: `${value}%` }} />
      </div>
      {showValue && <span className="font-mono text-sm tabular-nums">{value}%</span>}
    </div>
  );
}
