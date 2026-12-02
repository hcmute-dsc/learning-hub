import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { CLUB_LINKS, SITE_NAME } from '@/lib/club';

/** Decorative code lines, placed like the ones on the club hero. Hidden from screen readers. */
const CODE_LINES = [
  {
    text: '$ git clone https://github.com/hcmute-dsc/learning-hub-content',
    className: 'left-6 top-5 hidden md:block',
  },
  {
    text: "SELECT * FROM lessons WHERE status = 'published';",
    className: 'right-6 bottom-5 hidden md:block',
  },
];

export interface HeroStats {
  tracks: number;
  lessons: number;
  exercises: number;
}

/**
 * Full-width navy hero in the club style (`.hero-code-bg` in globals.css), two columns
 * on wide screens: headline + live catalog stats on the left, workflow preview on the right.
 * `w-screen` + `-translate-x-1/2` step outside the page container from layout.tsx,
 * and `-mt-8` cancels the container's top padding.
 */
export function HomeHero({ stats }: { stats?: HeroStats | null }) {
  return (
    <section className="hero-code-bg relative left-1/2 -mt-8 w-screen -translate-x-1/2 overflow-hidden border-b border-white/10 text-white">
      <div aria-hidden>
        {CODE_LINES.map((line) => (
          <p key={line.text} className={`hero-code-line absolute ${line.className}`}>
            {line.text}
          </p>
        ))}
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.15fr_0.92fr] lg:gap-12">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-500/35 bg-brand-500/15 px-3 py-1 font-mono text-xs font-semibold text-[#f39a77] sm:text-sm">
            <span>&gt;</span> {SITE_NAME}
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl">
            Học đi đôi với hành<span className="text-brand-500">_</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200/85 sm:text-lg">
            Chọn một lộ trình, làm bài tập nhỏ, nộp qua GitHub và nhận góp ý trực tiếp từ anh chị
            mentor trong CLB Sinh viên Lập trình HCMUTE.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/tracks" variant="primary" size="md">
              Xem lộ trình
              <Icon name="next" size="sm" />
            </ButtonLink>
            <a
              href={CLUB_LINKS.site}
              rel="noopener noreferrer"
              className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/5 px-4 text-sm font-semibold text-white transition-colors hover:border-white/50 hover:bg-white/10 sm:min-h-10"
            >
              Website CLB
              <Icon name="external" size="sm" />
            </a>
          </div>

          {stats && stats.tracks > 0 && (
            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-5">
              <div>
                <dt className="text-xs text-slate-300/80">Lộ trình</dt>
                <dd className="font-mono text-xl font-bold tabular-nums">{stats.tracks}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-300/80">Bài học</dt>
                <dd className="font-mono text-xl font-bold tabular-nums">{stats.lessons}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-300/80">Bài tập</dt>
                <dd className="font-mono text-xl font-bold tabular-nums">{stats.exercises}</dd>
              </div>
            </dl>
          )}
        </div>

        <WorkflowPreview />
      </div>
    </section>
  );
}

/** Illustrative preview of the Learning Hub loop: push -> auto-check -> mentor feedback. */
function WorkflowPreview() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-2xl border border-white/15 bg-[#0d1322]/90 shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-red-400" />
          <span className="size-2.5 rounded-full bg-amber-400" />
          <span className="size-2.5 rounded-full bg-emerald-400" />
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-300/85">
          <Icon name="pullRequest" size="sm" />
          sql-30-days · PR #42
        </span>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="rounded-lg border border-white/10 bg-[#060a14]/80 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-200">
          <p>
            <span className="text-[#f39a77]">$</span> git push origin feat/day-03-where
          </p>
          <p className="text-slate-400">Running PostgreSQL 16 checker…</p>
          <p>
            <span className="text-emerald-400">✓</span> 12/12 test cases passed{' '}
            <span className="text-slate-400">(0.4s)</span>
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-brand-solid font-mono text-xs font-bold text-white">
                MT
              </span>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-100">Mentor CLB</p>
                <p className="font-mono text-xs text-slate-400">Review bài nộp</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              <Icon name="check" size="sm" />
              Đạt
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-200/90">
            Truy vấn rõ ràng. Lưu ý dùng{' '}
            <code className="rounded-lg bg-white/10 px-1.5 py-0.5 font-mono text-xs text-sky-300">
              IS NULL
            </code>{' '}
            thay vì{' '}
            <code className="rounded-lg bg-white/10 px-1.5 py-0.5 font-mono text-xs text-sky-300">
              = NULL
            </code>{' '}
            ở bài 4 để không sót khách hàng chưa có thành phố.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-500/30 bg-brand-500/10 px-3.5 py-2.5">
          <p className="text-xs font-semibold text-slate-100">
            Tiến độ Chương 1 <span className="ml-1.5 font-mono text-[#f39a77]">5/7</span>
          </p>
          <div className="flex gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="size-3.5 rounded-full bg-emerald-500" />
            ))}
            <span className="size-3.5 rounded-full bg-brand-500" />
            <span className="size-3.5 rounded-full border border-white/30" />
          </div>
        </div>
      </div>
    </div>
  );
}
