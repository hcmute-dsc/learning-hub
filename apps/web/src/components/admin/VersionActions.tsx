'use client';

import { useState } from 'react';
import type { ContentVersionStatus } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Checkbox } from '@/components/ui/primitives/checkbox';
import { Label } from '@/components/ui/primitives/label';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { ConfirmDialog } from './ConfirmDialog';
import { shortSha, versionActions, type VersionAction } from './content-version';

const BUTTON_LABEL: Record<VersionAction, string> = {
  publish: 'Publish',
  restore: 'Khôi phục bản này',
  reapply: 'Áp dụng lại',
  reject: 'Từ chối',
};

/**
 * Publish / reject a draft, publish an older version again (rollback), or apply the live
 * version again (learning-hub#167). Every action asks first: publishing changes what every
 * member sees at once. Publishing posts on Discord only when it adds lessons, unless the
 * admin ticks "Thông báo lên Discord" (learning-hub#300).
 */
export function VersionActions({
  id,
  commitSha,
  status,
  diffText,
  addsNew,
  isAdmin,
}: {
  id: string;
  commitSha: string;
  status: ContentVersionStatus;
  /** short summary of the changes, shown in the confirmation */
  diffText: string;
  /** the version adds a track, lesson or exercise: Discord gets a post anyway */
  addsNew: boolean;
  isAdmin: boolean;
}) {
  const [asking, setAsking] = useState<VersionAction | null>(null);
  const [announce, setAnnounce] = useState(false);
  const { run, busy, problem } = useMutation();
  const actions = versionActions(status, isAdmin);

  if (!actions.length) {
    return !isAdmin && (status === 'draft' || status === 'superseded') ? (
      <p className="muted text-sm">Chỉ admin publish hoặc từ chối được phiên bản này.</p>
    ) : null;
  }

  async function confirm() {
    if (!asking) return;
    const path = asking === 'reject' ? 'reject' : 'publish';
    // re-applying the live version never posts (learning-hub#167), so it sends no choice
    const body = asking === 'publish' || asking === 'restore' ? { announce } : {};
    await run(() =>
      sendJson(`/admin/content/versions/${encodeURIComponent(id)}/${path}`, 'POST', body),
    );
    setAsking(null);
    setAnnounce(false);
  }

  const sha = shortSha(commitSha);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            onClick={() => setAsking(action)}
            disabled={busy}
            className={
              action === 'reject'
                ? 'press rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-800 hover:border-red-500 disabled:opacity-60 dark:border-red-800 dark:text-red-300'
                : 'press rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60'
            }
          >
            {BUTTON_LABEL[action]}
          </button>
        ))}
      </div>
      <ProblemAlert problem={problem} />

      <ConfirmDialog
        open={asking !== null}
        title={
          asking === 'reject'
            ? `Từ chối bản nháp ${sha}?`
            : asking === 'restore'
              ? `Khôi phục nội dung về commit ${sha}?`
              : asking === 'reapply'
                ? `Áp dụng lại commit ${sha}?`
                : `Publish commit ${sha}?`
        }
        confirmLabel={asking ? BUTTON_LABEL[asking] : ''}
        danger={asking === 'reject'}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => {
          setAsking(null);
          setAnnounce(false);
        }}
      >
        {asking === 'reject' ? (
          <p>
            Bản nháp sẽ không publish được nữa. Muốn dùng lại commit này thì phải sửa repo nội dung.
          </p>
        ) : asking === 'reapply' ? (
          <>
            <p>
              Ghi lại commit <code>{sha}</code> đang dùng vào dữ liệu của site. Dùng sau khi cập
              nhật app có thêm trường mới (ví dụ &quot;Bạn sẽ học được gì&quot;), vì nội dung không
              đổi nên không có commit mới để đồng bộ.
            </p>
            <p>Nội dung bài không đổi, nên không đăng Discord và không gửi thông báo.</p>
          </>
        ) : (
          <>
            <p>
              Nội dung mọi thành viên đang xem sẽ được thay ngay bằng commit <code>{sha}</code>.
              {asking === 'restore' && ' Đây là cách quay lại một phiên bản cũ.'}
            </p>
            <p>
              Thay đổi lúc đồng bộ: <strong>{diffText}</strong> (thêm · sửa · xóa). API tính lại
              trên dữ liệu hiện tại khi publish, nên số thật có thể khác.
            </p>
            <p>Bài bị xóa khỏi repo sẽ được lưu trữ, tiến độ của thành viên vẫn giữ.</p>
            <div className="flex items-start gap-2">
              <Checkbox
                id="announce-discord"
                checked={announce}
                onCheckedChange={(v) => setAnnounce(v === true)}
                disabled={busy}
                className="mt-0.5"
                aria-describedby="announce-discord-hint"
              />
              <div>
                <Label htmlFor="announce-discord">Thông báo lên Discord</Label>
                <p id="announce-discord-hint" className="muted mt-1 text-sm">
                  {addsNew
                    ? 'Có bài mới nên Discord tự có tin (chỉ ghi số bài đã sửa). Tick để liệt kê cả tên bài đã sửa.'
                    : 'Chỉ sửa bài cũ nên mặc định không đăng Discord. Tick nếu đây là thay đổi lớn cần báo thành viên.'}
                </p>
              </div>
            </div>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
