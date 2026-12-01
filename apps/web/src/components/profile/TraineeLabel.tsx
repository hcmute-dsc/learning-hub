import type { MentorTraineeStatus } from '@hub/shared';
import { traineeSummary } from '@/components/mentor-path/mentor-path';
import { api, ApiError } from '@/lib/api';

/**
 * "Mentor tập sự" on /u/<login> (learning-hub#143): shown while the member mentors a track
 * in their first term, until an admin ends it on /admin/mentors. A failed load just leaves
 * the label out.
 */
export async function TraineeLabel({ login }: { login: string }) {
  let status: MentorTraineeStatus;
  try {
    status = (
      await api<{ data: MentorTraineeStatus }>(
        `/members/${encodeURIComponent(login)}/mentor-trainee`,
      )
    ).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // redirects to /login keep working
    return null;
  }
  if (status.tracks.length === 0) return null;
  const summary = traineeSummary(status);
  return (
    <p
      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:bg-sky-950 dark:text-sky-200"
      title="Mentor mới, có mentor hướng dẫn trong kỳ đầu"
    >
      <span aria-hidden>🎓</span>
      Mentor tập sự · {summary}
    </p>
  );
}
