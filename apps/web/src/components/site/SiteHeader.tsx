import Link from 'next/link';
import type { Me } from '@hub/shared';
import { SITE_NAME } from '@/lib/club';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { ButtonLink } from '@/components/ui/Button';
import { BrandLogo } from './BrandLogo';
import { NavLink } from './NavLink';
import { ReviewCount } from './ReviewCount';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';
import { REVIEW_LINK, accountLinksFor, mainLinksFor } from './nav';

/**
 * Top bar (INFORMATION-ARCHITECTURE §1, learning-hub#97), three parts:
 *
 *   [HCMUTE DSC logo → home]  main links (≤ 4)          [theme] [bell] [avatar ▾ account menu]
 *
 * Which links each role gets is decided in nav.ts (guests: "Lộ trình" and "Đăng nhập").
 * Below md the main links move into the account menu, so the bar never wraps or scrolls.
 */
export function SiteHeader({ me }: { me: Me | null }) {
  const mainLinks = mainLinksFor(me);
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
      <nav
        aria-label="Chính"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:flex-nowrap md:gap-x-6"
      >
        <Link href="/" className="shrink-0" aria-label={`${SITE_NAME} — trang chủ`}>
          <BrandLogo height={30} />
        </Link>

        {mainLinks.length > 0 && (
          // Signed-in members get these links inside UserMenu below md; guests have no menu (#198),
          // so below sm their links sit on a second row instead of overflowing 375px with ThemeToggle.
          <ul
            className={
              me
                ? 'hidden items-center gap-5 md:flex'
                : 'order-last flex basis-full items-center gap-5 border-t border-[var(--border)]/70 pt-2 text-sm whitespace-nowrap sm:order-none sm:basis-auto sm:border-t-0 sm:pt-0'
            }
          >
            {mainLinks.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href}>
                  {item.label}
                  {item.href === REVIEW_LINK.href && <ReviewCount />}
                </NavLink>
              </li>
            ))}
          </ul>
        )}

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle persistToAccount={me?.status === 'active'} theme={me?.theme} />
          {me ? (
            <>
              {/* pending accounts have nothing to read yet and the API would refuse them */}
              {me.status === 'active' && <NotificationBell />}
              <UserMenu me={me} mainLinks={mainLinks} accountLinks={accountLinksFor(me)} />
            </>
          ) : (
            <ButtonLink href="/login" variant="primary" size="sm">
              Đăng nhập
            </ButtonLink>
          )}
        </div>
      </nav>
    </header>
  );
}
