import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { SiteFooter } from '@/components/site/SiteFooter';
import { BackToTop } from '@/components/site/BackToTop';
import { NavProgress } from '@/components/site/NavProgress';
import { SiteHeader } from '@/components/site/SiteHeader';
import { Toaster } from '@/components/ui/primitives/sonner';
import { TooltipProvider } from '@/components/ui/primitives/tooltip';
import { getMe } from '@/lib/api';
import { CLUB_SHORT_NAME, SITE_NAME } from '@/lib/club';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

/** Runs before first paint when no server theme is pinned, so local ThemeToggle does not flash. */
const THEME_INIT_SCRIPT =
  "try{var t=localStorage.getItem('hub-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}";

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
  const pinnedTheme = me && me.theme !== 'system' ? me.theme : undefined;
  return (
    // "system" leaves data-theme out so the device or local ThemeToggle decides.
    <html lang="vi" data-theme={pinnedTheme} suppressHydrationWarning>
      <head>
        {!pinnedTheme && <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />}
      </head>
      <body className="flex min-h-screen flex-col overflow-x-clip font-sans antialiased">
        {/* Tooltips need one provider above them; it only adds context, the pages stay
            Server Components. */}
        <TooltipProvider>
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
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
