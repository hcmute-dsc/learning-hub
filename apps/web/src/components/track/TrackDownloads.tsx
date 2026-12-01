import Link from 'next/link';
import type { TrackDownloadsView } from '@hub/shared';
import { loginHref } from '@/lib/login-href';
import { bundleAnchor, downloadViewerHref, downloadZipUrl, formatBytes } from './downloads';

const BUTTON =
  'press inline-block rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700';

/**
 * The download cards of the "Cài đặt" tab (learning-hub#170): one per bundle of track.yaml,
 * with its title, total size, a "Tải .zip" button and its files. A file opens the viewer
 * (copy or download it there). Visitors see a sign-in card: downloads are for members.
 */
export function TrackDownloads({
  trackSlug,
  view,
  signInPath,
}: {
  trackSlug: string;
  /** null for visitors */
  view: TrackDownloadsView | null;
  /** the page to come back to after signing in */
  signInPath: string;
}) {
  if (!view) {
    return (
      <section className="surface rounded-2xl p-5">
        <h2 className="text-lg font-semibold">Bộ file cài đặt</h2>
        <p className="muted mt-1 text-sm">
          Lộ trình này có sẵn file cài đặt để tải về, không cần dùng Git.
        </p>
        <Link href={loginHref(signInPath)} className={`${BUTTON} mt-3`}>
          Đăng nhập để tải
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {view.bundles.map((bundle) => (
        <section
          key={bundle.slug}
          id={bundleAnchor(bundle.slug)}
          className="surface scroll-mt-20 rounded-2xl p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{bundle.title}</h2>
              <p className="muted text-sm">
                {bundle.files.length} file · {formatBytes(bundle.size)}
              </p>
            </div>
            <a href={downloadZipUrl(trackSlug, bundle.slug)} download className={BUTTON}>
              Tải .zip
            </a>
          </div>
          <p className="muted mt-3 text-sm">
            Giải nén ra một thư mục, mở terminal trong thư mục <code>{trackSlug}</code> vừa giải nén
            rồi làm theo hướng dẫn bên dưới. Bấm vào một file để xem và chép nội dung.
          </p>
          <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
            {bundle.files.map((file) => (
              <li key={file.path} className="flex items-center justify-between gap-3 py-1.5">
                <Link
                  href={downloadViewerHref(trackSlug, bundle.slug, file.path)}
                  className="min-w-0 truncate font-mono text-brand-600 hover:underline"
                >
                  {file.path}
                </Link>
                <span className="muted shrink-0 tabular-nums">{formatBytes(file.size)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
