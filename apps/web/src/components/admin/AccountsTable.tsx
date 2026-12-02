'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { AdminUserRow } from '@hub/shared';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { formatDateTime } from '@/lib/format';
import {
  countByStatus,
  emailsText,
  filterAccounts,
  STATUS_LABEL,
  type StatusFilter,
} from './account-filter';
import { ApproveButton } from './ApproveButton';
import { memberReportHref } from './report-format';
import { RolesCell } from './RolesCell';
import { SuspendButton } from './SuspendButton';
import { useApproveAccount } from './use-approve';

const TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: STATUS_LABEL.pending },
  { value: 'active', label: STATUS_LABEL.active },
  { value: 'suspended', label: STATUS_LABEL.suspended },
];

const STATUS_TONE: Record<AdminUserRow['status'], 'warning' | 'success' | 'neutral'> = {
  pending: 'warning',
  active: 'success',
  suspended: 'neutral',
};

/**
 * Every account with its email (admin only, SECURITY §1). Filtering happens in the
 * browser: a club has at most a few thousand accounts (ADMIN_USERS_LIMIT).
 * `meId` is the viewing admin, who cannot suspend themselves or drop their own admin role.
 */
export function AccountsTable({ rows, meId }: { rows: AdminUserRow[]; meId: string }) {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const { approve, busy, problem, isApproving, isApproved } = useApproveAccount();

  const counts = useMemo(() => countByStatus(rows), [rows]);
  const shown = useMemo(() => filterAccounts(rows, status, search), [rows, status, search]);

  async function copyEmails() {
    await navigator.clipboard.writeText(emailsText(shown)).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              onClick={() => setStatus(tab.value)}
              className={`press rounded-full border px-3 py-1 text-sm ${
                status === tab.value
                  ? 'border-brand-500 bg-brand-50 font-medium text-brand-700'
                  : 'border-[var(--border)] hover:border-brand-500'
              }`}
            >
              {tab.label} ({counts[tab.value]})
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên, GitHub hoặc email…"
          aria-label="Tìm tài khoản"
          className="field min-w-0 flex-1 bg-[var(--bg)] px-3 py-1.5 sm:max-w-xs"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={copyEmails}
          disabled={shown.length === 0}
        >
          <span aria-live="polite">{copied ? '✓ Đã chép' : `Chép email (${shown.length})`}</span>
        </Button>
      </div>

      <ProblemAlert problem={problem} />

      {shown.length === 0 ? (
        <p className="muted text-sm">Không có tài khoản nào khớp.</p>
      ) : (
        <div className="table-wrap overflow-x-auto" tabIndex={0}>
          <table className="stack-table w-full md:min-w-[60rem] text-left text-sm">
            <thead className="muted">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 pr-4 font-medium">Thành viên</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Trạng thái</th>
                <th className="py-2 pr-4 font-medium">Vai trò</th>
                <th className="py-2 pr-4 font-medium">Tham gia</th>
                <th className="py-2 pr-4 font-medium">Đăng nhập gần nhất</th>
                <th className="py-2 font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody className="md:divide-y divide-[var(--border)]">
              {shown.map((row) => (
                <tr key={row.id}>
                  <td className="py-1 md:py-2 md:pr-4">
                    <div className="flex items-center gap-2">
                      <Avatar src={row.avatarUrl} size={28} />
                      <div className="min-w-0">
                        <div className="font-medium">{row.displayName}</div>
                        {row.status === 'active' ? (
                          <div className="flex flex-wrap items-center gap-x-2 text-xs">
                            <Link
                              href={`/u/${row.githubLogin}`}
                              className="muted hover:text-brand hover:underline"
                            >
                              @{row.githubLogin}
                            </Link>
                            <Link
                              href={memberReportHref(row.githubLogin)}
                              className="font-medium text-brand hover:underline"
                            >
                              Tiến độ →
                            </Link>
                          </div>
                        ) : (
                          <span className="muted text-xs">@{row.githubLogin}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td data-label="Email" className="py-1 md:py-2 md:pr-4">
                    {row.email ? (
                      <div className="min-w-0">
                        <span className="font-mono text-xs">{row.email}</span>
                        <div className={`text-xs ${row.onEmailList ? 'text-success' : 'muted'}`}>
                          {row.onEmailList
                            ? '✓ Có trong danh sách CLB'
                            : 'Không có trong danh sách CLB'}
                        </div>
                      </div>
                    ) : (
                      <span className="muted text-xs">GitHub không chia sẻ email</span>
                    )}
                  </td>
                  <td data-label="Trạng thái" className="py-1 md:py-2 md:pr-4">
                    {row.status === 'pending' && !isApproved(row.id) ? (
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONE.pending}>{STATUS_LABEL.pending}</Badge>
                        <ApproveButton
                          onClick={() => approve(row.id)}
                          disabled={busy}
                          approving={isApproving(row.id)}
                        />
                      </div>
                    ) : (
                      <Badge tone={STATUS_TONE[isApproved(row.id) ? 'active' : row.status]}>
                        {STATUS_LABEL[isApproved(row.id) ? 'active' : row.status]}
                      </Badge>
                    )}
                  </td>
                  <td data-label="Vai trò" className="py-1 md:py-2 md:pr-4 text-xs">
                    <RolesCell row={row} isSelf={row.id === meId} />
                  </td>
                  <td
                    data-label="Tham gia"
                    className="py-1 md:py-2 md:pr-4 text-xs md:whitespace-nowrap"
                  >
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td
                    data-label="Đăng nhập gần nhất"
                    className="py-1 md:py-2 md:pr-4 text-xs md:whitespace-nowrap"
                  >
                    {row.lastLoginAt ? formatDateTime(row.lastLoginAt) : '—'}
                  </td>
                  <td data-label="Thao tác" className="py-1 md:py-2">
                    <SuspendButton row={row} isSelf={row.id === meId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
