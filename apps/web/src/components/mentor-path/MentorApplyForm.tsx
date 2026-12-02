'use client';

import { useId, useState, type FormEvent } from 'react';
import { MENTOR_MOTIVATION_MAX } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Đăng ký làm mentor" for one track (learning-hub#143, #261): opens a short optional
 * motivation form, sends POST /me/mentor-applications, and keeps a confirmation banner
 * visible even after router.refresh() flips the track state to `pending`.
 */
export function MentorApplyForm({
  trackSlug,
  trackTitle,
  state = 'can_apply',
}: {
  trackSlug: string;
  trackTitle: string;
  state?: 'can_apply' | 'pending';
}) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [motivation, setMotivation] = useState('');
  const [justSubmitted, setJustSubmitted] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await run(() =>
      sendJson('/me/mentor-applications', 'POST', { trackSlug, motivation }),
    );
    if (res.ok) {
      setJustSubmitted(true);
      setOpen(false);
      setMotivation('');
    }
  }

  if (state === 'pending') {
    return (
      <div aria-live="polite" className="mt-2">
        {justSubmitted && (
          <Alert tone="success">Đã gửi đơn, admin sẽ trả lời qua chuông thông báo.</Alert>
        )}
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-2 space-y-2">
        <div aria-live="polite">
          {justSubmitted && (
            <Alert tone="success">Đã gửi đơn, admin sẽ trả lời qua chuông thông báo.</Alert>
          )}
        </div>
        {!justSubmitted && (
          <Button type="button" variant="primary" size="sm" onClick={() => setOpen(true)}>
            Đăng ký làm mentor
          </Button>
        )}
      </div>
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
        className="field w-full px-3 py-2 hover:border-brand-500/60"
      />
      <p className="muted text-xs">
        {motivation.length}/{MENTOR_MOTIVATION_MAX} ký tự. Admin đọc đơn và trả lời qua chuông thông
        báo.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
          {busy ? 'Đang gửi…' : 'Gửi đơn'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Hủy
        </Button>
      </div>
      <ProblemAlert problem={problem} />
    </form>
  );
}
