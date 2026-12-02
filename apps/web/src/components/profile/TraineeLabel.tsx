import type { MentorTraineeStatus } from '@hub/shared';
import { traineeSummary } from '@/components/mentor-path/mentor-path';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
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
    <p className="mt-2" title="Mentor mới, có mentor hướng dẫn trong kỳ đầu">
      <Badge tone="info">
        <Icon name="mentorPath" size="sm" />
        Mentor tập sự · {summary}
      </Badge>
    </p>
  );
}
