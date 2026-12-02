'use client';

import { useId, useState } from 'react';
import type { AdminCohortRow, AdminCohortsView, CohortMilestoneInput } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { controlClass } from '@/components/ui/form-field';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import {
  cohortCodeError,
  cohortDateError,
  defaultMilestones,
  formatLongVietnamDay,
  mapCohortErrors,
  nextMilestone,
  withModule,
  type CohortFieldErrors,
} from './cohort-format';

const FIELD = 'field bg-[var(--bg)] px-3 py-1.5';

/**
 * Create a cohort, or edit one (`cohort` given): title, dates and the milestones, each a
 * chapter of the track with a due day (learning-hub#134, #256, #274). The code and the track
 * are fixed once created, because members' enrollments point at the code.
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
  const id = useId();
  const [trackSlug, setTrackSlug] = useState(cohort?.track.slug ?? tracks[0]?.slug ?? '');
  const [code, setCode] = useState(cohort?.code ?? '');
  const [title, setTitle] = useState(cohort?.title ?? '');
  const [startsOn, setStartsOn] = useState(cohort?.startsOn ?? '');
  const [endsOn, setEndsOn] = useState(cohort?.endsOn ?? '');
  const [milestones, setMilestones] = useState<CohortMilestoneInput[]>(
    cohort?.milestones.map(({ moduleId, title: t, dueOn }) => ({ moduleId, title: t, dueOn })) ??
      [],
  );
  const [clientErrors, setClientErrors] = useState<CohortFieldErrors>({ milestoneRows: {} });
  const { run, busy, problem } = useMutation();
  const modules = tracks.find((t) => t.slug === trackSlug)?.modules ?? [];
  const dateError = cohortDateError(startsOn, endsOn);
  const apiErrors = mapCohortErrors(problem?.errors);
  const codeErr = clientErrors.code ?? apiErrors.code;
  const titleErr = clientErrors.title ?? apiErrors.title;
  const startsErr = clientErrors.startsOn ?? apiErrors.startsOn;
  const endsErr = dateError ?? clientErrors.endsOn ?? apiErrors.endsOn;
  const milestonesErr = clientErrors.milestones ?? apiErrors.milestones;
  const startsPreview = formatLongVietnamDay(startsOn);
  const endsPreview = formatLongVietnamDay(endsOn);

  function change(i: number, patch: Partial<CohortMilestoneInput>) {
    setMilestones((list) => list.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: CohortFieldErrors = { milestoneRows: {} };
    if (!cohort) {
      const cErr = cohortCodeError(code);
      if (cErr) nextErrors.code = cErr;
    }
    if (!title.trim()) nextErrors.title = 'Hãy nhập tên đợt học.';
    if (!startsOn) nextErrors.startsOn = 'Hãy chọn ngày bắt đầu.';
    if (!endsOn) nextErrors.endsOn = 'Hãy chọn ngày kết thúc.';
    else if (dateError) nextErrors.endsOn = dateError;
    milestones.forEach((m, i) => {
      const rowErr: { title?: string; dueOn?: string } = {};
      if (!m.title.trim()) rowErr.title = `Mốc ${i + 1}: hãy nhập tên mốc.`;
      if (!m.dueOn) rowErr.dueOn = `Mốc ${i + 1}: hãy chọn hạn hoàn thành.`;
      else if (startsOn && endsOn && !dateError && (m.dueOn < startsOn || m.dueOn > endsOn)) {
        rowErr.dueOn = `Mốc ${i + 1}: hạn phải nằm trong thời gian của đợt.`;
      }
      if (rowErr.title || rowErr.dueOn) nextErrors.milestoneRows[i] = rowErr;
    });
    const hasClientErr = Boolean(
      nextErrors.code ||
      nextErrors.title ||
      nextErrors.startsOn ||
      nextErrors.endsOn ||
      Object.keys(nextErrors.milestoneRows).length > 0,
    );
    setClientErrors(nextErrors);
    if (hasClientErr) return;

    const body = { title, startsOn, endsOn, milestones };
    const result = await run(() =>
      cohort
        ? sendJson(`/admin/cohorts/${encodeURIComponent(cohort.id)}`, 'PUT', body)
        : sendJson('/admin/cohorts', 'POST', { ...body, trackSlug, code: code.trim() }),
    );
    if (!result.ok) return;
    setClientErrors({ milestoneRows: {} });
    if (!cohort) {
      setCode('');
      setTitle('');
      setMilestones([]);
    }
    onDone?.();
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${id}-track`} label="Lộ trình">
          {(a11y) => (
            <select
              {...a11y}
              value={trackSlug}
              disabled={Boolean(cohort)}
              onChange={(e) => {
                setTrackSlug(e.target.value);
                setMilestones([]);
              }}
              className={`${controlClass()} bg-[var(--bg)]`}
            >
              {tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <FormField
          id={`${id}-code`}
          label="Mã đợt (dùng trong link mời)"
          hint="Chữ thường, số và dấu gạch ngang. Không đổi được sau khi tạo."
          error={codeErr}
          required
        >
          {(a11y) => (
            <input
              {...a11y}
              value={code}
              disabled={Boolean(cohort)}
              onChange={(e) => {
                setCode(e.target.value.toLowerCase());
                setClientErrors((prev) => ({ ...prev, code: undefined }));
              }}
              placeholder="git-study-jam-2026"
              maxLength={40}
              className={`${controlClass(Boolean(codeErr))} bg-[var(--bg)] font-mono`}
            />
          )}
        </FormField>

        <div className="sm:col-span-2">
          <FormField id={`${id}-title`} label="Tên đợt" error={titleErr} required>
            {(a11y) => (
              <input
                {...a11y}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setClientErrors((prev) => ({ ...prev, title: undefined }));
                }}
                maxLength={80}
                className={`${controlClass(Boolean(titleErr))} bg-[var(--bg)]`}
              />
            )}
          </FormField>
        </div>

        <FormField
          id={`${id}-starts`}
          label="Bắt đầu"
          hint={startsPreview ?? undefined}
          error={startsErr}
          required
        >
          {(a11y) => (
            <input
              {...a11y}
              type="date"
              value={startsOn}
              onChange={(e) => {
                setStartsOn(e.target.value);
                setClientErrors((prev) => ({ ...prev, startsOn: undefined }));
              }}
              className={`${controlClass(Boolean(startsErr))} bg-[var(--bg)]`}
            />
          )}
        </FormField>

        <FormField
          id={`${id}-ends`}
          label="Kết thúc"
          hint={endsPreview ?? undefined}
          error={endsErr ?? undefined}
          required
        >
          {(a11y) => (
            <input
              {...a11y}
              type="date"
              value={endsOn}
              min={startsOn || undefined}
              onChange={(e) => {
                setEndsOn(e.target.value);
                setClientErrors((prev) => ({ ...prev, endsOn: undefined }));
              }}
              className={`${controlClass(Boolean(endsErr))} bg-[var(--bg)]`}
            />
          )}
        </FormField>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Mốc theo tuần ({milestones.length})</legend>
        {milestonesErr && (
          <p role="alert" className="text-sm text-danger">
            {milestonesErr}
          </p>
        )}
        {milestones.map((m, i) => {
          const rowErr = {
            ...apiErrors.milestoneRows[i],
            ...clientErrors.milestoneRows[i],
          };
          const duePreview = formatLongVietnamDay(m.dueOn);
          const rowMessages = [rowErr.moduleId, rowErr.title, rowErr.dueOn].filter(
            Boolean,
          ) as string[];
          return (
            <div key={i} className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="muted w-6 text-sm">{i + 1}.</span>
                <select
                  aria-label={`Chương của mốc ${i + 1}`}
                  aria-invalid={rowErr.moduleId ? true : undefined}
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
                  aria-invalid={rowErr.title ? true : undefined}
                  value={m.title}
                  onChange={(e) => change(i, { title: e.target.value })}
                  maxLength={120}
                  className={`${FIELD} min-w-0 flex-1 ${rowErr.title ? 'border-danger-line' : ''}`}
                />
                <input
                  type="date"
                  aria-label={`Hạn của mốc ${i + 1}`}
                  aria-invalid={rowErr.dueOn ? true : undefined}
                  value={m.dueOn}
                  onChange={(e) => change(i, { dueOn: e.target.value })}
                  className={`${FIELD} ${rowErr.dueOn ? 'border-danger-line' : ''}`}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setMilestones((list) => list.filter((_, j) => j !== i))}
                  aria-label={`Bỏ mốc ${i + 1}`}
                >
                  ×
                </Button>
              </div>
              {duePreview && (
                <p className="muted pl-8 text-xs">
                  Hạn mốc {i + 1}: {duePreview}
                </p>
              )}
              {rowMessages.map((msg) => (
                <p key={msg} role="alert" className="pl-8 text-xs text-danger">
                  {msg}
                </p>
              ))}
            </div>
          );
        })}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={modules.length === 0 || !startsOn || !endsOn || Boolean(dateError)}
            onClick={() => setMilestones(defaultMilestones(modules, startsOn, endsOn))}
          >
            Chia đều các chương theo tuần
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={modules.length === 0}
            onClick={() =>
              setMilestones((list) => {
                const next = nextMilestone(modules, list, endsOn);
                return next ? [...list, next] : list;
              })
            }
          >
            Thêm mốc
          </Button>
        </div>
      </fieldset>

      <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
        {cohort ? 'Lưu thay đổi' : 'Tạo đợt'}
      </Button>
      <ProblemAlert problem={problem} />
    </form>
  );
}
