import Link from 'next/link';
import type { ReviewQueueItem } from '@hub/shared';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { formatDateTime } from '@/lib/format';
import { ClaimButton } from './ClaimButton';
import { formatWaiting } from './review-form';

/**
 * The review queue, oldest first (FRONTEND-DESIGN, E7, #250). A row waiting longer than the
 * target gets a warning "Quá hạn" badge (words, not only color). Every row links to the
 * read-only submission view so a mentor can inspect the work before claiming it.
 */
export function ReviewQueueTable({ items, meId }: { items: ReviewQueueItem[]; meId: string }) {
  return (
    <div className="overflow-x-auto md:rounded-xl md:border md:border-[var(--border)]">
      <table className="stack-table w-full md:min-w-[46rem] border-collapse text-left text-sm">
        <caption className="sr-only">Bài nộp đang chờ review, cũ nhất trước</caption>
        <thead className="bg-[var(--code-bg)]">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Thành viên
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Bài tập
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Nộp lúc
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Đã chờ
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Người nhận
            </th>
            <th scope="col" className="px-3 py-2">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const claimedByMe = item.openReview?.reviewer.id === meId;
            const isOwn = item.member.id === meId;
            const href = `/review/${item.submissionId}`;
            return (
              <tr key={item.submissionId} className="border-[var(--border)] align-top md:border-t">
                <td className="py-1 md:px-3 md:py-2.5">
                  <span className="flex items-center gap-2">
                    <Avatar src={item.member.avatarUrl} size={28} />
                    <span className="min-w-0">
                      <span className="block font-medium">{item.member.displayName}</span>
                      <span className="muted block text-xs">@{item.member.githubLogin}</span>
                    </span>
                  </span>
                </td>
                <td data-label="Bài tập" className="py-1 md:px-3 md:py-2.5">
                  <div className="min-w-0">
                    <Link
                      href={href}
                      prefetch={false}
                      className="block font-medium underline-offset-2 hover:text-brand hover:underline"
                    >
                      {item.exercise.title}
                    </Link>
                    <span className="muted block text-xs">
                      {item.track.title} · lần {item.attempt}
                    </span>
                  </div>
                </td>
                <td data-label="Nộp lúc" className="py-1 md:px-3 md:py-2.5 md:whitespace-nowrap">
                  <time dateTime={item.submittedAt}>{formatDateTime(item.submittedAt)}</time>
                </td>
                <td data-label="Đã chờ" className="py-1 md:px-3 md:py-2.5 md:whitespace-nowrap">
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 md:flex-nowrap">
                    <span>{formatWaiting(item.hoursWaiting)}</span>
                    {item.overTarget && <Badge tone="warning">Quá hạn</Badge>}
                  </span>
                </td>
                <td data-label="Người nhận" className="py-1 md:px-3 md:py-2.5">
                  {item.openReview ? (
                    <span className="flex items-center gap-1.5">
                      <Avatar src={item.openReview.reviewer.avatarUrl} size={20} />
                      {claimedByMe ? 'Bạn' : item.openReview.reviewer.displayName}
                    </span>
                  ) : (
                    <span className="muted">Chưa ai nhận</span>
                  )}
                </td>
                <td className="py-1 md:px-3 md:py-2.5 text-right">
                  {claimedByMe ? (
                    <ButtonLink href={href} prefetch={false} variant="secondary" size="sm">
                      Tiếp tục
                      <Icon name="next" size="sm" />
                    </ButtonLink>
                  ) : item.openReview || isOwn ? (
                    <ButtonLink href={href} prefetch={false} variant="secondary" size="sm">
                      {isOwn ? 'Xem bài của bạn' : 'Xem'}
                    </ButtonLink>
                  ) : (
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      <ButtonLink href={href} prefetch={false} variant="secondary" size="sm">
                        Xem
                      </ButtonLink>
                      <ClaimButton submissionId={item.submissionId} openAfter compact />
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
