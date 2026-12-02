import type { ProblemDetails } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { formatProblem } from './problem-alert';

/**
 * Shows an API problem+json error (FRONTEND-DESIGN §7, learning-hub#255, #257).
 * The live region stays mounted in the DOM so screen readers announce the error when it appears.
 */
export function ProblemAlert({ problem }: { problem: ProblemDetails | null }) {
  const formatted = problem ? formatProblem(problem) : null;
  return (
    <div aria-live="assertive" role="alert">
      {formatted && (
        <div className="mt-3 rounded-xl border border-danger-line bg-danger-soft p-3 text-sm text-danger">
          <div className="flex items-start gap-2">
            <Icon name="error" size="sm" className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{formatted.headline}</p>
              {formatted.extra && <p className="mt-1 text-[var(--text)]">{formatted.extra}</p>}
              {formatted.items.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[var(--text)]">
                  {formatted.items.map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              )}
              {formatted.requestId && (
                <p className="muted mt-2 text-xs">
                  Mã lỗi:{' '}
                  <code className="font-mono text-[var(--text)]">{formatted.requestId}</code>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
