import 'server-only';
import { COHORT_CODE_PATTERN, type CohortChip, type CohortInvite } from '@hub/shared';
import { api, ApiError } from './api';

/** The signed-in member's cohort chips (learning-hub#134), one per track with a cohort. */
export async function loadMyCohortChips(): Promise<CohortChip[]> {
  return (await api<{ data: CohortChip[] }>('/me/cohorts')).data;
}

/**
 * The cohort behind an invitation link, or null when the code is malformed, unknown or not
 * of this track: the track page then simply shows no banner.
 */
export async function loadCohortInvite(slug: string, code: string): Promise<CohortInvite | null> {
  if (code.length > 40 || !COHORT_CODE_PATTERN.test(code)) return null;
  try {
    const path = `/tracks/${encodeURIComponent(slug)}/cohort/invite?code=${encodeURIComponent(code)}`;
    return (await api<{ data: CohortInvite }>(path)).data;
  } catch (e) {
    if (e instanceof ApiError && e.problem.status < 500) return null;
    throw e;
  }
}
