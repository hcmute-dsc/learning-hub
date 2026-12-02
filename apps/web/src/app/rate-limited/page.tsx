import type { Metadata } from 'next';
import Link from 'next/link';
import { returnPathOrNull } from '@/lib/login-href';

export const metadata: Metadata = {
  title: 'Thao tác quá nhanh',
  robots: { index: false, follow: false },
};

/**
 * Shown when the API answers 429 Too Many Requests during SSR (learning-hub#193),
 * instead of the generic 500 error boundary.
 */
export default async function RateLimitedPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const raw = (await searchParams).next;
  const retryHref = returnPathOrNull(typeof raw === 'string' ? raw : null) ?? '/';

  return (
    <section
      role="alert"
      className="surface mx-auto my-10 max-w-md rounded-2xl p-8 text-center shadow-sm"
    >
      <p className="font-mono text-sm font-semibold text-brand-600">429</p>
      <h1 className="mt-1 text-2xl font-bold">Bạn thao tác quá nhanh</h1>
      <p className="muted mt-2 text-sm">
        Hệ thống đang tạm giới hạn số lượt tải trong một phút. Hãy chờ khoảng 1 phút rồi thử lại
        nhé.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href={retryHref}
          className="press rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Thử lại
        </Link>
        <Link
          href="/"
          className="press rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium hover:border-brand-500"
        >
          Về trang chủ
        </Link>
      </div>
    </section>
  );
}
