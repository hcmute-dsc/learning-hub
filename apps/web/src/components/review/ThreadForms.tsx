'use client';

import { useId, useState, type FormEvent } from 'react';
import {
  REVIEW_MESSAGE_MAX,
  REVIEW_THANKS_MAX,
  type ReviewMessage,
  type ReviewThanksView,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { messageError, thanksError } from './review-thread';

const FIELD_CLASS = 'field w-full px-3 py-2 hover:border-brand-500/60';

const path = (reviewId: string, rest: string) => `/reviews/${encodeURIComponent(reviewId)}/${rest}`;

/** A new message in the conversation (Markdown). The refreshed page shows it in the list. */
export function ReplyForm({ reviewId }: { reviewId: string }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = messageError(text);
    setError(found);
    if (found) return;
    const result = await run(() =>
      sendJson<ReviewMessage>(path(reviewId, 'messages'), 'POST', { bodyMd: text.trim() }),
    );
    if (result.ok) setText('');
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-2">
      <label htmlFor={id} className="sr-only">
        Tin nhắn
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={REVIEW_MESSAGE_MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        placeholder="Viết câu hỏi hoặc trả lời…"
        className={FIELD_CLASS}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-hint`} className="muted text-xs">
          Hỗ trợ Markdown. Chỉ thành viên, mentor của review này và admin đọc được.
        </p>
        <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
          {busy ? 'Đang gửi…' : 'Gửi'}
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <ProblemAlert problem={problem} />
    </form>
  );
}

/** The member's one thank-you note to the mentor (plain text, cannot be edited). */
export function ThanksForm({ reviewId }: { reviewId: string }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-2 hover:underline sm:min-h-0"
      >
        <Icon name="thanks" size="sm" />
        Gửi lời cảm ơn mentor
      </button>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = thanksError(text);
    setError(found);
    if (found) return;
    await run(() =>
      sendJson<ReviewThanksView>(path(reviewId, 'thanks'), 'POST', { body: text.trim() }),
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        Lời cảm ơn mentor
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={REVIEW_THANKS_MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint`}
        className={FIELD_CLASS}
      />
      <p id={`${id}-hint`} className="muted text-xs">
        Gửi một lần, không sửa được. Mentor có thể chọn hiện lời cảm ơn này, kèm tên bạn, trên hồ sơ
        của họ.
      </p>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
        {busy ? 'Đang gửi…' : 'Gửi lời cảm ơn'}
      </Button>
      <ProblemAlert problem={problem} />
    </form>
  );
}

/** The mentor shows or hides the note on their profile. */
export function ThanksVisibility({ reviewId, isPublic }: { reviewId: string; isPublic: boolean }) {
  const { run, busy, problem } = useMutation();
  return (
    <div className="mt-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-0">
        <input
          type="checkbox"
          checked={isPublic}
          disabled={busy}
          onChange={(e) =>
            run(() =>
              sendJson<ReviewThanksView>(path(reviewId, 'thanks/visibility'), 'PUT', {
                isPublic: e.target.checked,
              }),
            )
          }
        />
        Hiện trên hồ sơ của tôi
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
