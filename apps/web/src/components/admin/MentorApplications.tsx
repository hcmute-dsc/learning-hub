'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import {
  MENTOR_DECISION_NOTE_MAX,
  MENTOR_PATH_MIN_HELPFUL_ANSWERS,
  MENTOR_PATH_MIN_HELPFUL_PEER_REVIEWS,
  type AdminMentorApplication,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Avatar } from '@/components/ui/Avatar';
import { sendJson } from '@/lib/client-api';
import { formatLongDate } from '@/lib/format';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Đơn đăng ký làm mentor" on /admin/mentors (learning-hub#143). Approving gives the mentor
 * role and the track, by default as "Mentor tập sự" with a guide; rejecting can carry a
 * note the member reads on their profile. Both are in the audit log, and the member gets a
 * bell. If another admin decided first, the API answers 409 and the refreshed list drops it.
 */
export function MentorApplications({ applications }: { applications: AdminMentorApplication[] }) {
  return (
    <section aria-labelledby="mentor-applications" className="surface rounded-xl p-5">
      <h2 id="mentor-applications" className="font-semibold">
        Đơn đăng ký làm mentor ({applications.length})
      </h2>
      <p className="muted mt-1 text-sm">
        Điều kiện gợi ý: xong lộ trình, {MENTOR_PATH_MIN_HELPFUL_ANSWERS} câu trả lời Hỏi đáp và{' '}
        {MENTOR_PATH_MIN_HELPFUL_PEER_REVIEWS} góp ý chéo được đánh dấu hữu ích.
      </p>
      {applications.length === 0 ? (
        <p className="muted mt-3 text-sm">Chưa có đơn nào đang chờ.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {applications.map((app) => (
            <li key={app.id}>
              <ApplicationCard app={app} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ApplicationCard({ app }: { app: AdminMentorApplication }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [trainee, setTrainee] = useState(true);
  const [guideId, setGuideId] = useState(app.guides[0]?.id ?? '');
  const [note, setNote] = useState('');
  const path = `/admin/mentors/applications/${encodeURIComponent(app.id)}`;
  const who = `@${app.applicant.githubLogin}`;

  return (
    <article className="rounded-lg border border-[var(--border)] p-4 text-sm">
      <header className="flex flex-wrap items-center gap-2">
        <Avatar src={app.applicant.avatarUrl} size={28} />
        <span className="font-medium">{app.applicant.displayName}</span>
        <Link
          href={`/u/${encodeURIComponent(app.applicant.githubLogin)}`}
          prefetch={false}
          className="muted text-xs hover:underline"
        >
          {who}
        </Link>
        <span className="muted">· muốn làm mentor</span>
        <span className="font-medium">{app.track.title}</span>
      </header>
      <p className="muted mt-1 text-xs">
        Gửi {formatLongDate(app.createdAt)} · {app.helpfulAnswers} câu trả lời hữu ích ·{' '}
        {app.helpfulPeerReviews} góp ý chéo hữu ích
      </p>
      {app.motivation ? (
        <p className="mt-2 whitespace-pre-line italic">“{app.motivation}”</p>
      ) : (
        <p className="muted mt-2 italic">Không ghi động lực.</p>
      )}

      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="font-medium">Duyệt</legend>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={trainee}
              onChange={(e) => setTrainee(e.target.checked)}
            />
            Mentor tập sự trong kỳ đầu
          </label>
          {trainee && (
            <div>
              <label htmlFor={`${id}-guide`} className="block">
                Mentor hướng dẫn
              </label>
              <select
                id={`${id}-guide`}
                value={guideId}
                onChange={(e) => setGuideId(e.target.value)}
                className="mt-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
              >
                <option value="">Chưa chọn</option>
                {app.guides.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.displayName} (@{g.githubLogin})
                  </option>
                ))}
              </select>
              {app.guides.length === 0 && (
                <p className="muted mt-1 text-xs">Track này chưa có mentor nào để hướng dẫn.</p>
              )}
            </div>
          )}
          <button
            type="button"
            aria-busy={busy}
            onClick={() =>
              run(() =>
                sendJson(`${path}/approve`, 'POST', { trainee, guideMentorId: guideId || null }),
              )
            }
            className="press rounded-md bg-brand-600 px-3 py-1.5 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Duyệt, cấp vai trò mentor
          </button>
        </fieldset>

        <fieldset className="space-y-2" disabled={busy}>
          <legend className="font-medium">Từ chối</legend>
          <label htmlFor={`${id}-note`} className="block">
            Góp ý cho {who} <span className="muted">(không bắt buộc, bạn ấy đọc trên hồ sơ)</span>
          </label>
          <textarea
            id={`${id}-note`}
            rows={2}
            maxLength={MENTOR_DECISION_NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
          />
          <button
            type="button"
            aria-busy={busy}
            onClick={() => run(() => sendJson(`${path}/reject`, 'POST', { note }))}
            className="press rounded-md border border-[var(--border)] px-3 py-1.5 font-medium hover:border-red-500 disabled:opacity-50"
          >
            Từ chối
          </button>
        </fieldset>
      </div>
      <ProblemAlert problem={problem} />
    </article>
  );
}
