import type { ExerciseState } from '@hub/shared';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import type { Tone } from '@/components/ui/tone';
import { EXERCISE_STATE_LABEL } from '@/lib/labels';

const STATE_TONE: Record<ExerciseState, Tone> = {
  locked: 'neutral',
  not_started: 'neutral',
  attempted: 'warning',
  testing: 'info',
  in_review: 'info',
  needs_changes: 'warning',
  completed: 'success',
};

const STATE_ICON: Partial<Record<ExerciseState, IconName>> = {
  locked: 'locked',
  testing: 'pending',
  in_review: 'inReview',
  needs_changes: 'edit',
  completed: 'done',
};

/** The one place that shows an ExerciseState (FRONTEND-DESIGN §4, #251, #252). */
export function ExerciseStateBadge({ state }: { state: ExerciseState }) {
  const label = EXERCISE_STATE_LABEL[state];
  const icon = STATE_ICON[state];
  return (
    <Badge tone={STATE_TONE[state]}>
      {icon ? <Icon name={icon} size="sm" /> : <span aria-hidden>{label.icon}</span>}
      {label.text}
    </Badge>
  );
}
