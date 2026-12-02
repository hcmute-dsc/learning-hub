import type { ProblemDetails } from '@hub/shared';
import { ERROR_MESSAGE } from '@/lib/labels';

const FALLBACK_HEADLINE = 'Có lỗi xảy ra. Thử lại sau ít phút.';

/** True when text contains Vietnamese diacritics (distinguishes user copy from raw English/Zod). */
export function isVietnamese(text: string | undefined | null): boolean {
  return Boolean(text && /[À-ỹđĐ]/u.test(text));
}

function normalize(text: string): string {
  return text
    .trim()
    .replace(/[.。]+$/, '')
    .toLowerCase();
}

export interface FormattedProblem {
  headline: string;
  extra: string | null;
  items: string[];
  requestId: string | null;
}

/**
 * Formats an API problem+json response into plain Vietnamese (#255, #257):
 * - Hides English fallback titles and raw Zod field paths/messages.
 * - Avoids duplicating the generic ERROR_MESSAGE headline when title repeats the same text.
 * - Surfaces requestId only on 5xx errors so members can report server failures.
 */
export function formatProblem(problem: ProblemDetails): FormattedProblem {
  const headline =
    problem.status === 0
      ? problem.title
      : (ERROR_MESSAGE[problem.code] ??
        (isVietnamese(problem.title) ? problem.title : FALLBACK_HEADLINE));

  let extra: string | null = null;
  if (problem.status !== 0) {
    const parts: string[] = [];
    if (isVietnamese(problem.title) && normalize(problem.title) !== normalize(headline)) {
      parts.push(problem.title.trim());
    }
    if (
      problem.detail &&
      isVietnamese(problem.detail) &&
      normalize(problem.detail) !== normalize(headline) &&
      !parts.some((p) => normalize(p) === normalize(problem.detail!))
    ) {
      parts.push(problem.detail.trim());
    }
    if (parts.length > 0) extra = parts.join(': ');
  }

  const seen = new Set<string>();
  const items: string[] = [];
  for (const err of problem.errors ?? []) {
    if (!isVietnamese(err.message)) continue;
    const msg = err.message.trim();
    const key = normalize(msg);
    if (seen.has(key) || key === normalize(headline)) continue;
    seen.add(key);
    items.push(msg);
  }

  const requestId = problem.status >= 500 && problem.requestId ? problem.requestId : null;
  return { headline, extra, items, requestId };
}
