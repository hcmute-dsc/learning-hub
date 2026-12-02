'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { NextItem, TrackProgress } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { trackContinueTarget } from './track-cta';

/**
 * "Bắt đầu học" enrolls the member (POST /tracks/:slug/enrollments) and navigates straight
 * to the setup page or first lesson (#246); once enrolled the same spot becomes the single
 * primary CTA matching dashboard.
 */
export function EnrollButton({
  slug,
  enrolled,
  completed,
  next,
  hasSetup = false,
  doneCount = 0,
}: {
  slug: string;
  enrolled: boolean;
  completed: boolean;
  next: NextItem | null;
  hasSetup?: boolean;
  doneCount?: number;
}) {
  const router = useRouter();
  const { run, busy, problem } = useMutation();
  const [justEnrolled, setJustEnrolled] = useState<TrackProgress | null>(null);
  const isEnrolled = enrolled || justEnrolled !== null;
  const nextItem = justEnrolled ? justEnrolled.next : next;
  const isCompleted = justEnrolled ? justEnrolled.status === 'completed' : completed;
  const effectiveSetup = justEnrolled ? justEnrolled.hasSetup : hasSetup;
  const effectiveDone = justEnrolled
    ? justEnrolled.lessons.done + justEnrolled.exercises.done
    : doneCount;

  if (isEnrolled) {
    const target = trackContinueTarget({
      slug,
      hasSetup: effectiveSetup,
      doneCount: effectiveDone,
      completed: isCompleted,
      next: nextItem,
    });
    if (target.kind === 'completed') {
      return (
        <p className="inline-flex items-center gap-2 rounded-xl border border-success-line bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          <Icon name="done" size="sm" />
          Bạn đã hoàn thành lộ trình này.
        </p>
      );
    }
    if (target.kind === 'empty') {
      return <p className="muted text-sm">Lộ trình này chưa có bài học hay bài tập nào.</p>;
    }
    return (
      <ButtonLink href={target.href} variant="primary" className="max-w-full">
        <span className="truncate">{target.label}</span>
        <Icon name="next" size="sm" />
      </ButtonLink>
    );
  }

  async function enroll() {
    const result = await run(() =>
      sendJson<TrackProgress>(`/tracks/${encodeURIComponent(slug)}/enrollments`, 'POST', {}),
    );
    if (!result.ok) return;
    setJustEnrolled(result.data);
    const target = trackContinueTarget({
      slug,
      hasSetup: result.data.hasSetup,
      doneCount: result.data.lessons.done + result.data.exercises.done,
      completed: result.data.status === 'completed',
      next: result.data.next,
    });
    if (target.kind === 'setup' || target.kind === 'next') {
      router.push(target.href);
    }
  }

  return (
    <div>
      <Button type="button" variant="primary" onClick={enroll} disabled={busy} aria-busy={busy}>
        {busy ? 'Đang ghi danh…' : 'Bắt đầu học'}
        {!busy && <Icon name="next" size="sm" />}
      </Button>
      <ProblemAlert problem={problem} />
    </div>
  );
}
