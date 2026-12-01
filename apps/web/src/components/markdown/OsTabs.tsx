'use client';

import { useId, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { getOsChoice, getServerOsChoice, setOsChoice, subscribeOsChoice } from './os-choice';
import { OS_LABEL, osLabel, pickTab, tabsOf, type Os, type OsTab } from './os-tabs';

/**
 * One command written for each OS (learning-hub#181): tabs "Windows | macOS | Linux" over the
 * code blocks of one `<div data-os-tabs>` (os-tabs.ts). Each block keeps its own CodeBlock
 * and copy button.
 *
 * - The open tab is the visitor's choice, shared by every OsTabs on the page and remembered
 *   (os-choice.ts); before any choice it is the OS of their machine.
 * - On the server, and without JS, there are no tabs: every block shows under its OS label,
 *   so nothing is hidden from a reader whose JS did not load.
 * - Keyboard: the tabs are one Tab stop; ←/→ move between them, Home/End go to the ends.
 */
export function OsTabs({ blocks, panels }: { blocks: Os[][]; panels: ReactNode[] }) {
  const id = useId();
  const choice = useSyncExternalStore(subscribeOsChoice, getOsChoice, getServerOsChoice);
  const tabs = tabsOf(blocks);
  const open = choice === null ? null : pickTab(tabs, choice === 'unknown' ? null : choice);
  const tabId = (os: Os) => `${id}-tab-${os}`;
  const panelId = (index: number) => `${id}-panel-${index}`;
  // A block shown by two tabs (macos,linux) is named by the open one, else its first one.
  const labelOf = (index: number, shown: OsTab) =>
    shown.panel === index ? shown.os : (tabs.find((t) => t.panel === index)?.os ?? shown.os);

  function select(os: Os) {
    document.getElementById(tabId(os))?.focus();
    setOsChoice(os);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!open) return;
    const at = tabs.findIndex((t) => t.os === open.os);
    const next = {
      ArrowLeft: tabs[(at - 1 + tabs.length) % tabs.length],
      ArrowRight: tabs[(at + 1) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[e.key];
    if (!next) return;
    e.preventDefault();
    select(next.os);
  }

  return (
    <div className="os-tabs flex flex-col gap-2">
      {open && (
        <div role="tablist" aria-label="Hệ điều hành" className="flex flex-wrap gap-1 text-sm">
          {tabs.map((t) => (
            <button
              key={t.os}
              type="button"
              role="tab"
              id={tabId(t.os)}
              aria-selected={t.os === open.os}
              aria-controls={panelId(t.panel)}
              tabIndex={t.os === open.os ? 0 : -1}
              onClick={() => select(t.os)}
              onKeyDown={onKeyDown}
              className={`min-h-11 rounded-md px-3 sm:min-h-8 ${
                t.os === open.os
                  ? 'bg-brand-50 font-medium text-brand-700'
                  : 'muted hover:text-brand-600'
              }`}
            >
              {OS_LABEL[t.os]}
            </button>
          ))}
        </div>
      )}
      {panels.map((panel, index) => (
        <div
          key={index}
          id={panelId(index)}
          role={open ? 'tabpanel' : undefined}
          aria-labelledby={open ? tabId(labelOf(index, open)) : undefined}
          hidden={open ? open.panel !== index : undefined}
        >
          {!open && (
            <p className="muted mb-1 font-sans text-xs font-medium">
              {osLabel(blocks[index] ?? [])}
            </p>
          )}
          {panel}
        </div>
      ))}
    </div>
  );
}
