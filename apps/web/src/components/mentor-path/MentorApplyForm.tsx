'use client';

import { useId, useState, type FormEvent } from 'react';
import { MENTOR_MOTIVATION_MAX } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Đăng ký làm mentor" for one track (learning-hub#143): a button that opens a short,
 * optional motivation, then POST /me/mentor-applications. The refreshed card shows
 * "đang chờ duyệt" instead of the form.
 */
export function MentorApplyForm({
  trackSlug,
  trackTitle,
}: {
  trackSlug: string;
  trackTitle: string;
}) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [motivation, setMotivation] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(() => sendJson('/me/mentor-applications', 'POST', { trackSlug, motivation }));
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press mt-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        Đăng ký làm mentor
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-2">
      <label htmlFor={id} className="block font-medium">
        Vì sao bạn muốn làm mentor {trackTitle}?{' '}
        <span className="muted font-normal">(không bắt buộc)</span>
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={MENTOR_MOTIVATION_MAX}
        value={motivation}
        onChange={(e) => setMotivation(e.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:border-brand-500/60 focus:border-brand-500"
      />
      <p className="muted text-xs">
        {motivation.length}/{MENTOR_MOTIVATION_MAX} ký tự. Admin đọc đơn và trả lời qua chuông thông
        báo.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="press rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {busy ? 'Đang gửi…' : 'Gửi đơn'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="press rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:border-brand-500"
        >
          Huỷ
        </button>
      </div>
      <ProblemAlert problem={problem} />
    </form>
  );
}
