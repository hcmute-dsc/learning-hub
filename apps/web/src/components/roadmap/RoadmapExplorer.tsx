'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MyRoadmapProgress, RoadmapView } from '@hub/shared';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { RoadmapNodeCard } from './RoadmapNodeCard';
import { RoadmapPanel } from './RoadmapPanel';
import { highlightOf, laneGroups, nodeAnchor, statusOf, type NodeDetail } from './roadmap';

const HASH = /^#node-(.+)$/;

/**
 * The interactive map (learning-hub#231). The lanes are stops along one vertical spine, like
 * roadmap.sh: on wide screens the spine runs down the middle and the topics zigzag left and
 * right of it, each joined to it by one short line, so no line ever crosses another; on
 * phones the spine runs down the left and every topic hangs off it. How topics of different
 * lanes relate is shown on demand: pointing at or opening a topic lights up the related
 * ones with their relation ("Cần học trước"…) and dims the rest, and the panel lists them.
 *
 * `#node-<id>` in the address opens that topic, so a topic can be shared as a link.
 */
export function RoadmapExplorer({
  map,
  progress,
  details,
}: {
  map: RoadmapView;
  progress: MyRoadmapProgress | null;
  details: Record<string, NodeDetail>;
}) {
  const groups = useMemo(() => laneGroups(map), [map]);
  const currentId = progress?.current?.nodeId ?? null;
  const [selected, setSelected] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const cards = useRef(new Map<string, HTMLButtonElement>());

  const focusId = selected ?? pointed;
  const related = useMemo(() => highlightOf(map, focusId), [map, focusId]);

  const open = useCallback(
    (id: string, scroll: boolean) => {
      if (!details[id]) return;
      setSelected(id);
      history.replaceState(null, '', `#${nodeAnchor(id)}`);
      if (scroll) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        cards.current
          .get(id)
          ?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
    },
    [details],
  );

  const close = useCallback(() => {
    const id = selected;
    setSelected(null);
    history.replaceState(null, '', location.pathname + location.search);
    // back to the topic the panel was about (learning-hub#231)
    if (id) cards.current.get(id)?.focus({ preventScroll: true });
  }, [selected]);

  // open the topic named in the address, now and when an in-page link changes it
  useEffect(() => {
    const fromHash = () => {
      const match = HASH.exec(location.hash);
      if (match) open(decodeURIComponent(match[1]), true);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [open]);

  return (
    <>
      <div className="relative">
        {/* the spine: left on phones, centre on wide screens */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-3 w-0.5 -translate-x-1/2 bg-[var(--border)] lg:left-1/2"
        />
        {groups.map((group, index) => {
          const headingId = `lane-${group.lane.id}`;
          return (
            <section
              key={group.lane.id}
              aria-labelledby={headingId}
              className={`relative ${index > 0 ? 'mt-12' : ''}`}
            >
              <header className="relative pl-8 lg:pl-0 lg:text-center">
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-2.5 h-3 w-3 -translate-x-1/2 rounded-full bg-brand-600 ring-4 ring-[var(--bg)] lg:hidden"
                />
                <h2
                  id={headingId}
                  className="inline-block rounded-full bg-brand-600 px-4 py-1.5 text-base font-bold text-white lg:relative"
                >
                  {group.lane.title}
                </h2>
                {group.lane.summary && (
                  <p className="muted mx-auto mt-2 max-w-md bg-[var(--bg)] text-sm">
                    <InlineMarkdown text={group.lane.summary} />
                  </p>
                )}
              </header>
              <ol role="list" className="mt-6 space-y-6">
                {group.nodes.map(({ node, side }) => {
                  const dim = focusId !== null && node.id !== focusId && !related.has(node.id);
                  return (
                    <li
                      key={node.id}
                      className={`relative pl-8 transition-opacity lg:w-1/2 lg:pl-0 ${
                        side === 'left' ? 'lg:pr-10' : 'lg:ml-auto lg:pl-10'
                      } ${dim ? 'opacity-40' : ''}`}
                    >
                      {/* the short line from the spine to the card */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-3 top-8 h-0.5 w-5 bg-[var(--border)] lg:w-10 ${
                          side === 'left' ? 'lg:left-auto lg:right-0' : 'lg:left-0'
                        }`}
                      />
                      <RoadmapNodeCard
                        ref={(el) => {
                          if (el) cards.current.set(node.id, el);
                          else cards.current.delete(node.id);
                        }}
                        node={node}
                        status={statusOf(node, progress)}
                        current={node.id === currentId}
                        selected={node.id === selected}
                        relation={related.get(node.id) ?? null}
                        onOpen={() => (node.id === selected ? close() : open(node.id, false))}
                        onPoint={(on) =>
                          setPointed((was) => (on ? node.id : was === node.id ? null : was))
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      {selected && details[selected] && (
        <RoadmapPanel detail={details[selected]} onClose={close} onJump={(id) => open(id, true)} />
      )}
    </>
  );
}
