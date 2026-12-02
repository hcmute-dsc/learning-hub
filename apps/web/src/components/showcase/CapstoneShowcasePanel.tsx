import Link from 'next/link';
import type { MyCapstoneShowcase } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api';
import { RemoveEntryButton } from './RemoveEntryButton';
import { ShowcaseForm } from './ShowcaseForm';
import { linkLabel, showcaseHref } from './showcase';

/**
 * "Đăng lên trang trưng bày" on the capstone's page (learning-hub#140). Before a mentor
 * approves the capstone it only says so; after that, the member can publish the project,
 * edit it and take it down. The repo link is the approved submission, never typed here.
 */
export async function CapstoneShowcasePanel({
  exerciseId,
  trackSlug,
}: {
  exerciseId: string;
  trackSlug: string;
}) {
  const { data } = await api<{ data: MyCapstoneShowcase }>(
    `/showcase/capstones/${encodeURIComponent(exerciseId)}`,
  );
  const { repoUrl, entry } = data;

  return (
    <section aria-labelledby="showcase-title" className="surface rounded-2xl p-5">
      <h2 id="showcase-title" className="flex items-center gap-2 text-lg font-semibold">
        <Icon name="project" size="md" className="text-brand" />
        Trang trưng bày dự án
      </h2>

      {!repoUrl ? (
        <p className="muted mt-1 text-sm">
          Đây là dự án cuối khóa. Khi mentor duyệt bài, bạn có thể đăng nó lên{' '}
          <Link
            href={showcaseHref({ track: trackSlug })}
            className="text-brand-600 hover:underline"
          >
            trang trưng bày
          </Link>{' '}
          cho cả CLB xem.
        </p>
      ) : (
        <div className="mt-1 space-y-4">
          <p className="muted text-sm">
            {entry ? (
              <>
                Dự án của bạn đang ở{' '}
                <Link
                  href={showcaseHref({ track: trackSlug })}
                  className="text-brand-600 hover:underline"
                >
                  trang trưng bày
                </Link>
                . Sửa nội dung bên dưới hoặc gỡ xuống lúc nào cũng được.
              </>
            ) : (
              'Mentor đã duyệt dự án của bạn. Đăng lên trang trưng bày để cả CLB cùng xem nhé.'
            )}
          </p>
          <p className="text-sm">
            <span className="font-medium">Link mã nguồn</span>{' '}
            <span className="muted">(bài nộp đã được duyệt)</span>:{' '}
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono break-all text-brand hover:underline"
            >
              {linkLabel(repoUrl)}
            </a>
          </p>
          <ShowcaseForm exerciseId={exerciseId} entry={entry} />
          {entry && (
            <RemoveEntryButton entryId={entry.id} title={entry.title} label="Gỡ dự án xuống" />
          )}
        </div>
      )}
    </section>
  );
}
