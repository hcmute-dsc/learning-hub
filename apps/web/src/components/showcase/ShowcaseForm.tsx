'use client';

import { useId, useState, type FormEvent } from 'react';
import {
  SHOWCASE_DESCRIPTION_MAX,
  SHOWCASE_TITLE_MAX,
  SHOWCASE_URL_MAX,
  type ShowcaseEntry,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import {
  checkShowcaseForm,
  formValuesFrom,
  type ShowcaseFormErrors,
  type ShowcaseFormValues,
} from './showcase';

const FIELD_CLASS =
  'mt-1.5 w-full rounded-lg border bg-[var(--surface)] px-3 py-2 text-sm transition-colors hover:border-brand-500/60 focus:border-brand-500';

/**
 * Publish or edit the member's capstone on /showcase: PUT /showcase/capstones/:exerciseId
 * (the same call creates and updates). Name, short description and an optional https demo
 * link; checked with the API's schema before sending (checkShowcaseForm).
 */
export function ShowcaseForm({
  exerciseId,
  entry,
}: {
  exerciseId: string;
  entry: ShowcaseEntry | null;
}) {
  const { run, busy, problem, setProblem } = useMutation();
  const id = useId();
  const [values, setValues] = useState<ShowcaseFormValues>(() => formValuesFrom(entry));
  const [errors, setErrors] = useState<ShowcaseFormErrors>({});
  const [saved, setSaved] = useState(false);

  function edit(field: keyof ShowcaseFormValues, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setSaved(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSaved(false);
    const checked = checkShowcaseForm(values);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    const result = await run(() =>
      sendJson<ShowcaseEntry>(
        `/showcase/capstones/${encodeURIComponent(exerciseId)}`,
        'PUT',
        checked.data,
      ),
    );
    if (result.ok) setSaved(true);
  }

  const field = (name: keyof ShowcaseFormValues) => ({
    id: `${id}-${name}`,
    value: values[name],
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    className: `${FIELD_CLASS} ${errors[name] ? 'border-red-500 dark:border-red-400' : 'border-[var(--border)]'}`,
  });
  const error = (name: keyof ShowcaseFormValues) =>
    errors[name] && (
      <p id={`${id}-${name}-error`} className="mt-1 text-sm text-red-700 dark:text-red-300">
        <span aria-hidden>⚠ </span>
        {errors[name]}
      </p>
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div>
        <label htmlFor={`${id}-title`} className="block text-sm font-medium">
          Tên dự án
        </label>
        <input
          {...field('title')}
          type="text"
          maxLength={SHOWCASE_TITLE_MAX}
          placeholder="Ví dụ: Web bán sách cũ cho sinh viên"
          onChange={(e) => edit('title', e.target.value)}
        />
        {error('title')}
      </div>
      <div>
        <label htmlFor={`${id}-description`} className="block text-sm font-medium">
          Giới thiệu ngắn
        </label>
        <textarea
          {...field('description')}
          rows={4}
          maxLength={SHOWCASE_DESCRIPTION_MAX}
          placeholder="Dự án làm gì, dùng công nghệ gì, bạn học được gì."
          onChange={(e) => edit('description', e.target.value)}
        />
        <p className="muted text-xs">
          {values.description.trim().length}/{SHOWCASE_DESCRIPTION_MAX} ký tự
        </p>
        {error('description')}
      </div>
      <div>
        <label htmlFor={`${id}-demoUrl`} className="block text-sm font-medium">
          Link demo <span className="muted font-normal">(không bắt buộc)</span>
        </label>
        <input
          {...field('demoUrl')}
          type="url"
          inputMode="url"
          maxLength={SHOWCASE_URL_MAX}
          placeholder="https://…"
          onChange={(e) => edit('demoUrl', e.target.value)}
        />
        {error('demoUrl')}
      </div>

      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="press w-full rounded-lg bg-brand-600 px-4 py-2.5 font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {busy ? 'Đang lưu…' : entry ? 'Lưu thay đổi' : 'Đăng lên trang trưng bày'}
      </button>

      <div aria-live="polite">
        {saved && !busy && (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            Đã lưu. Dự án của bạn đang hiện trên trang trưng bày.
          </p>
        )}
      </div>
      <ProblemAlert problem={problem} />
    </form>
  );
}
