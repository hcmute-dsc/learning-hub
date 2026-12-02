'use client';

import { useState } from 'react';
import type { LessonProgressInput, LessonStatus, NextItem } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { itemHref } from './links';

/**
 * "Đánh dấu đã học": PUT /lessons/:id/progress (#249). `useMutation` refreshes the page
 * server data so the header badge and sidebar outline update right away, and shows "Bài sau".
 */
export function MarkLessonDone({
  lessonId,
  status,
  next = null,
}: {
  lessonId: string;
  status: LessonStatus;
  next?: NextItem | null;
}) {
  const { run, busy, problem } = useMutation();
  const [savedNow, setSavedNow] = useState(false);
  const done = status === 'completed' || savedNow;

  async function markDone() {
    const body: LessonProgressInput = { status: 'completed' };
    const result = await run(() =>
      sendJson(`/lessons/${encodeURIComponent(lessonId)}/progress`, 'PUT', body),
    );
    if (result.ok) setSavedNow(true);
  }

  return (
    <div>
      <p aria-live="polite" className="sr-only">
        {done ? 'Bài học đã được đánh dấu là đã học.' : ''}
      </p>
      {done ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 font-medium text-success">
            <Icon name="done" size="sm" />
            Bạn đã học xong bài này.
          </p>
          {next && (
            <ButtonLink href={itemHref(next)} variant="primary" size="sm">
              Bài sau
              <Icon name="next" size="sm" />
            </ButtonLink>
          )}
        </div>
      ) : (
        <Button type="button" variant="primary" onClick={markDone} disabled={busy} aria-busy={busy}>
          {busy ? 'Đang lưu…' : 'Đánh dấu đã học'}
        </Button>
      )}
      <ProblemAlert problem={problem} />
    </div>
  );
}
