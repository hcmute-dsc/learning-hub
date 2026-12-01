import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { SiteFooter } from '@/components/site/SiteFooter';
import { BackToTop } from '@/components/site/BackToTop';
import { NavProgress } from '@/components/site/NavProgress';
import { SiteHeader } from '@/components/site/SiteHeader';
import { getMe } from '@/lib/api';
import { CLUB_SHORT_NAME, SITE_NAME } from '@/lib/club';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

const DESCRIPTION = `Học lập trình bằng cách làm cùng ${CLUB_SHORT_NAME}: lộ trình miễn phí, bài học ngắn, bài tập nộp qua GitHub và góp ý từ mentor.`;

/**
 * Defaults for every page (learning-hub#165). Public pages add their own description and
 * canonical address with publicPageMetadata (lib/seo.ts); relative URLs resolve against
 * `metadataBase`.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  icons: { apple: '/brand/apple-touch-icon.png' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'vi_VN',
    title: SITE_NAME,
    description: DESCRIPTION,
    images: [{ url: '/brand/hcmute-dsc-mark.png', alt: CLUB_SHORT_NAME }],
  },
  twitter: { card: 'summary', title: SITE_NAME, description: DESCRIPTION },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  return (
    // "system" leaves data-theme out so the device decides (see @custom-variant dark in globals.css).
    <html lang="vi" data-theme={me && me.theme !== 'system' ? me.theme : undefined}>
      <body className="flex min-h-screen flex-col overflow-x-clip font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-2">
          Bỏ qua tới nội dung
        </a>
        {/* useSearchParams needs a Suspense boundary so pages can still render statically. */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <SiteHeader me={me} />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none"
        >
          {children}
        </main>
        <SiteFooter />
        <BackToTop />
      </body>
    </html>
  );
}
