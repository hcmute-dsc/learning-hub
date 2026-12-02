'use client';

import { useState } from 'react';
import type { AdminCohortRow, AdminCohortsView, CohortMilestoneInput } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { cohortDateError, defaultMilestones, nextMilestone, withModule } from './cohort-format';

const FIELD = 'rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm';
const BUTTON =
  'press rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:border-brand-500 disabled:opacity-50';

/**
 * Create a cohort, or edit one (`cohort` given): title, dates and the milestones, each a
 * chapter of the track with a due day (learning-hub#134). The code and the track are fixed
 * once created, because members' enrollments point at the code.
 */
export function CohortForm({
  tracks,
  cohort,
  onDone,
}: {
  tracks: AdminCohortsView['tracks'];
  cohort?: AdminCohortRow;
  onDone?: () => void;
}) {
  const [trackSlug, setTrackSlug] = useState(cohort?.track.slug ?? tracks[0]?.slug ?? '');
  const [code, setCode] = useState(cohort?.code ?? '');
  const [title, setTitle] = useState(cohort?.title ?? '');
  const [startsOn, setStartsOn] = useState(cohort?.startsOn ?? '');
  const [endsOn, setEndsOn] = useState(cohort?.endsOn ?? '');
  const [milestones, setMilestones] = useState<CohortMilestoneInput[]>(
    cohort?.milestones.map(({ moduleId, title: t, dueOn }) => ({ moduleId, title: t, dueOn })) ??
      [],
  );
  const { run, busy, problem } = useMutation();
  const modules = tracks.find((t) => t.slug === trackSlug)?.modules ?? [];
  const dateError = cohortDateError(startsOn, endsOn);

  function change(i: number, patch: Partial<CohortMilestoneInput>) {
    setMilestones((list) => list.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = { title, startsOn, endsOn, milestones };
    const result = await run(() =>
      cohort
        ? sendJson(`/admin/cohorts/${encodeURIComponent(cohort.id)}`, 'PUT', body)
        : sendJson('/admin/cohorts', 'POST', { ...body, trackSlug, code }),
    );
    if (!result.ok) return;
    if (!cohort) {
      setCode('');
      setTitle('');
      setMilestones([]);
    }
    onDone?.();
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Track</span>
          <select
            value={trackSlug}
            disabled={Boolean(cohort)}
            onChange={(e) => {
              setTrackSlug(e.target.value);
              setMilestones([]);
            }}
            className={`${FIELD} w-full`}
          >
            {tracks.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Mã đợt (dùng trong link mời)</span>
          <input
            value={code}
            disabled={Boolean(cohort)}
            onChange={(e) => setCode(e.target.value.toLowerCase())}
            placeholder="git-study-jam-2026"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={40}
            required
            className={`${FIELD} w-full`}
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="block font-medium">Tên đợt</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            required
            className={`${FIELD} w-full`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Bắt đầu</span>
          <input
            type="date"
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
            required
            className={`${FIELD} w-full`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Kết thúc</span>
          <input
            type="date"
            value={endsOn}
            min={startsOn || undefined}
            onChange={(e) => setEndsOn(e.target.value)}
            required
            className={`${FIELD} w-full`}
          />
        </label>
        {dateError && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300 sm:col-span-2">
            {dateError}
          </p>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Mốc theo tuần ({milestones.length})</legend>
        {milestones.map((m, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <span className="muted w-6 text-sm">{i + 1}.</span>
            <select
              aria-label={`Chương của mốc ${i + 1}`}
              value={m.moduleId}
              onChange={(e) =>
                setMilestones((list) =>
                  list.map((x, j) => (j === i ? withModule(x, e.target.value, modules) : x)),
                )
              }
              className={FIELD}
            >
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.title}
                </option>
              ))}
            </select>
            <input
              aria-label={`Tên mốc ${i + 1}`}
              value={m.title}
              onChange={(e) => change(i, { title: e.target.value })}
              maxLength={120}
              required
              className={`${FIELD} min-w-0 flex-1`}
            />
            <input
              type="date"
              aria-label={`Hạn của mốc ${i + 1}`}
              value={m.dueOn}
              onChange={(e) => change(i, { dueOn: e.target.value })}
              required
              className={FIELD}
            />
            <button
              type="button"
              onClick={() => setMilestones((list) => list.filter((_, j) => j !== i))}
              aria-label={`Bỏ mốc ${i + 1}`}
              className={BUTTON}
            >
              ×
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={modules.length === 0 || !startsOn || !endsOn || Boolean(dateError)}
            onClick={() => setMilestones(defaultMilestones(modules, startsOn, endsOn))}
            className={BUTTON}
          >
            Chia đều các chương theo tuần
          </button>
          <button
            type="button"
            disabled={modules.length === 0}
            onClick={() =>
              setMilestones((list) => {
                const next = nextMilestone(modules, list, endsOn);
                return next ? [...list, next] : list;
              })
            }
            className={BUTTON}
          >
            Thêm mốc
          </button>
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="press rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {cohort ? 'Lưu thay đổi' : 'Tạo đợt'}
      </button>
      <ProblemAlert problem={problem} />
    </form>
  );
}
