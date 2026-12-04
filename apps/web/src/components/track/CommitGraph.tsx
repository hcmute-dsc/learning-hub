import type { ReactNode } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import type { FinishState, GraphChapter, GraphFinish, GraphItemRow } from './commit-graph';
import { ScrollToCurrent } from './ScrollToCurrent';
import { TONE_DOT_CLASS, TONE_LABEL, ToneIcon } from './tone';

/**
 * Track progress drawn like `git log --graph` (learning-hub#316): chapters are nodes on
 * the main lane, each chapter's lessons and exercises are dots on its branch. Plain HTML
 * lists carry the order and the text; the per-row SVG only draws the lines, so screen
 * readers get "Chương 2 › Bài học: JOIN – Hoàn thành" and never the drawing.
 *
 * Lane x positions match the dots: main lane 10px (a 20px node at the left edge), branch
 * lane 30px (a 20px dot after 20px of padding).
 */
export function CommitGraph({
  chapters,
  finish,
}: {
  chapters: GraphChapter[];
  finish: GraphFinish;
}) {
  return (
    // Vertical and scrollable on every screen: a 65-item track would be ~3000px tall
    // at 44px per row, so the list scrolls inside the panel instead of pushing the page.
    <ScrollToCurrent className="max-h-[28rem] overflow-y-auto overscroll-contain pr-1">
      <ol aria-label="Các chương, bài học và bài tập theo thứ tự học">
        {chapters.map((chapter) => (
          <li key={chapter.id}>
            <ChapterRow chapter={chapter} />
            {chapter.items.length > 0 && (
              <ol aria-label={`Bài trong chương ${chapter.number}`}>
                {chapter.items.map((row) => (
                  <ItemRow key={row.item.id} row={row} />
                ))}
              </ol>
            )}
          </li>
        ))}
        {chapters.length > 0 && (
          <li>
            <FinishRow finish={finish} />
          </li>
        )}
      </ol>
    </ScrollToCurrent>
  );
}

/** One row of lines. viewBox is 40×40 stretched to the row; strokes keep their width. */
function Rail({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 40"
      preserveAspectRatio="none"
      className="text-neutral pointer-events-none absolute inset-y-0 left-0 h-full w-10 opacity-60"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      {children}
    </svg>
  );
}

const LINE = { vectorEffect: 'non-scaling-stroke' } as const;

function ChapterRow({ chapter }: { chapter: GraphChapter }) {
  const status = TONE_LABEL[chapter.tone];
  return (
    <div className="relative flex min-h-11 items-center gap-3 sm:min-h-10">
      <Rail>
        {chapter.lineAbove && <line x1="10" y1="0" x2="10" y2="20" {...LINE} />}
        <line x1="10" y1="20" x2="10" y2="40" {...LINE} />
        {chapter.fork && <path d="M10 20 C10 32 30 28 30 40" {...LINE} />}
      </Rail>
      <span
        aria-hidden
        title={status}
        className={`relative grid size-5 shrink-0 place-items-center rounded-full border-2 ${TONE_DOT_CLASS[chapter.tone]}`}
      >
        <ToneIcon tone={chapter.tone} className="size-2.5" />
      </span>
      <h3 className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 text-sm font-semibold">
        <span className="min-w-0 break-words">
          <span className="muted mr-1 font-mono">{String(chapter.number).padStart(2, '0')}</span>
          {chapter.title}
          <span className="sr-only"> – {status}</span>
        </span>
        <span className="muted font-mono text-xs font-normal tabular-nums">
          {chapter.done}/{chapter.total}
          <span className="sr-only"> bài đã xong</span>
        </span>
      </h3>
    </div>
  );
}

function ItemRow({ row }: { row: GraphItemRow }) {
  const { item, current } = row;
  const kind = item.kind === 'lesson' ? 'Bài học' : 'Bài tập';
  // The name starts with the visible title's context and always says the status in words
  // (WCAG 1.4.1, 2.5.3); the same text is the hover tooltip.
  const label = `${kind}: ${item.title} – ${item.statusText}${current ? ' (bạn đang ở đây)' : ''}`;
  return (
    <li className="relative">
      <Rail>
        <line x1="10" y1="0" x2="10" y2="40" {...LINE} />
        <line x1="30" y1="0" x2="30" y2="20" {...LINE} />
        {row.branchBelow && <line x1="30" y1="20" x2="30" y2="40" {...LINE} />}
        {row.merge && <path d="M30 20 C30 32 10 28 10 40" {...LINE} />}
      </Rail>
      <Link
        prefetch={false}
        href={item.href}
        aria-label={label}
        aria-current={current ? 'step' : undefined}
        title={label}
        // No hover background: an opaque fill would paint over the lane lines drawn
        // under the row, so hover underlines the title instead.
        className="group/graph-row relative flex min-h-11 items-center gap-3 rounded-md py-1 pl-5 pr-2 sm:min-h-9"
      >
        <span
          aria-hidden
          className={`grid size-5 shrink-0 place-items-center border-2 ${
            // Lessons are round, exercises square: a second cue besides the text.
            item.kind === 'lesson' ? 'rounded-full' : 'rounded-md'
          } ${TONE_DOT_CLASS[item.tone]} ${current ? 'ring-2 ring-brand-solid ring-offset-2 ring-offset-[var(--surface)]' : ''}`}
        >
          <ToneIcon tone={item.tone} className="size-2.5" />
        </span>
        <span className="min-w-0 flex-1 break-words text-sm group-hover/graph-row:underline">
          {item.title}
        </span>
        {current && <Badge tone="brand">Bạn đang ở đây</Badge>}
      </Link>
    </li>
  );
}

/**
 * Earned is filled like a done dot; the others stay outlined (locked one dashed) on the
 * page surface, so the incoming lane line stops at the border instead of the icon.
 */
const FINISH_NODE_CLASS: Record<FinishState, string> = {
  earned: TONE_DOT_CLASS.done,
  locked: `${TONE_DOT_CLASS.locked} bg-[var(--surface)]`,
  preview: `${TONE_DOT_CLASS.todo} muted bg-[var(--surface)]`,
};

/**
 * The end of the main lane: the track's result, its certificate (learning-hub#332).
 * The main lane comes in from above (the last chapter's branch has merged into it) and
 * stops here. The status is always in words next to the node, not only its color.
 */
function FinishRow({ finish }: { finish: GraphFinish }) {
  const body = (
    <>
      <span
        aria-hidden
        className={`relative grid size-5 shrink-0 place-items-center rounded-full border-2 ${FINISH_NODE_CLASS[finish.state]}`}
      >
        <Icon name={finish.state === 'locked' ? 'locked' : 'certificate'} className="size-3" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold">Hoàn thành lộ trình · Chứng nhận</span>
        <span
          className={`text-xs ${finish.state === 'earned' ? 'font-medium text-success group-hover/graph-row:underline' : 'muted'}`}
        >
          {finish.statusText}
        </span>
      </span>
    </>
  );
  return (
    <div className="relative">
      <Rail>
        <line x1="10" y1="0" x2="10" y2="20" {...LINE} />
      </Rail>
      {finish.href ? (
        <Link
          prefetch={false}
          href={finish.href}
          title={finish.statusText}
          className="group/graph-row relative flex min-h-11 items-center gap-3 rounded-md py-1 pr-2"
        >
          {body}
        </Link>
      ) : (
        <div
          title={finish.statusText}
          className="relative flex min-h-11 items-center gap-3 py-1 pr-2"
        >
          {body}
        </div>
      )}
    </div>
  );
}
