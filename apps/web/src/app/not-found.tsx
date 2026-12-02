import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang',
  robots: { index: false, follow: false },
};

/**
 * Custom 404 page in Vietnamese (learning-hub#194), styled with the site's light/dark theme
 * instead of Next.js's default English black-background fallback.
 */
export default function NotFoundPage() {
  return (
    <section className="surface mx-auto my-10 max-w-md rounded-2xl p-8 text-center shadow-sm">
      <p className="font-mono text-sm font-semibold text-brand-600">404</p>
      <h1 className="mt-1 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="muted mt-2 text-sm">
        Đường dẫn có thể đã thay đổi, bài học chưa được xuất bản, hoặc chứng nhận không tồn tại.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/tracks"
          className="press rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Xem lộ trình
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
