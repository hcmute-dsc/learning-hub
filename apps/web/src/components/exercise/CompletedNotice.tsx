import { Icon } from '@/components/ui/Icon';

/**
 * Shown instead of the submit panel once a quiz, code or project exercise is completed (#254).
 * Kept to one compact line because the header badge already announces "Hoàn thành".
 */
export function CompletedNotice() {
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-success">
      <Icon name="done" size="sm" />
      <span>Bạn đã hoàn thành bài tập này. Xem lại các lần nộp trong lịch sử bên dưới.</span>
    </p>
  );
}
