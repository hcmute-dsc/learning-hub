'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  centeredScrollLeft,
  findActiveTab,
  groupAdminTabs,
  isTabActive,
  type AdminTab,
} from './admin-tabs';
import { TAB_STRIP, sidebarLinkClass, tabLinkClass } from '@/components/ui/tab-strip';

/**
 * Navigation of the admin area (learning-hub#340). From `lg` the tabs form a sidebar,
 * grouped into sections. Below `lg` they are one row that scrolls sideways without a
 * scrollbar, and the open tab is scrolled into the middle (learning-hub#97). Both lists
 * render and CSS shows one of them. Client component for usePathname and the scroll.
 */
export function AdminTabs({ tabs, children }: { tabs: AdminTab[]; children: ReactNode }) {
  const pathname = usePathname();
  const stripRef = useRef<HTMLUListElement>(null);
  const openTab = findActiveTab(tabs, pathname);
  const groups = groupAdminTabs(tabs);

  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = centeredScrollLeft(active.offsetLeft, active.offsetWidth, strip.clientWidth);
  }, [pathname]);

  return (
    <div className="space-y-6 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
      <nav aria-label="Quản trị" className="border-b border-[var(--border)] lg:hidden">
        <ul ref={stripRef} className={TAB_STRIP}>
          {tabs.map((tab) => {
            const active = isTabActive(tab, pathname);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={tabLinkClass(active)}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Quản trị" className="hidden lg:sticky lg:top-6 lg:block">
        {groups.map((group) => (
          <div key={group.id} className="mb-5 last:mb-0">
            {group.label && <p className="muted px-3 pb-1 text-xs font-semibold">{group.label}</p>}
            <ul className="space-y-1">
              {group.tabs.map((tab) => {
                const active = tab === openTab;
                return (
                  <li key={tab.href}>
                    <Link
                      href={tab.href}
                      aria-current={active ? 'page' : undefined}
                      className={sidebarLinkClass(active)}
                    >
                      {tab.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
