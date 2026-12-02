'use client';

import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SITE_NAME } from '@/lib/club';
import { CONTRIBUTE_LINKS } from '@/lib/contribute';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = `Có lỗi xảy ra · ${SITE_NAME}`;
  }, []);

  async function copyDigest() {
    if (!error.digest) return;
    try {
      await navigator.clipboard?.writeText(error.digest);
      setCopied(true);
    } catch {
      // Clipboard blocked: the digest stays selectable in the code box.
    }
  }

  return (
    <section role="alert" className="surface mx-auto max-w-md rounded-2xl p-8 text-center">
      <Icon name="error" size="lg" className="mx-auto text-danger" />
      <h1 className="mt-3 text-xl font-bold">Có lỗi xảy ra</h1>
      <p className="muted mt-2 text-sm">
        {error.digest
          ? 'Bấm Thử lại. Nếu vẫn lỗi, gửi mã bên dưới cho Ban kỹ thuật qua trang báo lỗi hoặc kênh Discord CLB.'
          : 'Bấm Thử lại. Nếu vẫn lỗi, báo cho Ban kỹ thuật qua trang báo lỗi hoặc kênh Discord CLB.'}
      </p>

      {error.digest && (
        <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2">
          <code className="truncate font-mono text-xs">{error.digest}</code>
          <Button type="button" variant="secondary" size="sm" onClick={copyDigest}>
            <Icon name={copied ? 'check' : 'copy'} size="sm" />
            {copied ? 'Đã chép' : 'Chép mã'}
          </Button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" variant="primary" onClick={reset}>
          Thử lại
        </Button>
        <ButtonLink href="/dashboard" variant="secondary">
          Về bảng điều khiển
        </ButtonLink>
      </div>

      <p className="mt-4 text-xs">
        <a
          href={CONTRIBUTE_LINKS.appBug}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 font-medium text-brand hover:underline sm:min-h-0"
        >
          Báo lỗi cho Ban kỹ thuật
          <Icon name="external" size="sm" />
        </a>
      </p>
    </section>
  );
}
