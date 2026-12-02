import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { AuditLogRow, AuditPage, Me } from '@hub/shared';
import { actionLabel } from '@/components/admin/audit-format';
import { AuditTable } from '@/components/admin/AuditTable';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Nhật ký' };

/** Same rule as the API's query schema, so a hand-edited URL shows everything instead of failing. */
const ACTION_CODE = /^[a-z_.]{1,60}$/;

/** Admin "Nhật ký" (SECURITY §11): who changed roles, accounts, the email list and content. */
export default async function AuditPageRoute({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const { data: me } = await api<{ data: Me }>('/auth/me');
  if (!me.roles.includes('admin')) notFound();

  const { action: rawAction } = await searchParams;
  const action = rawAction && ACTION_CODE.test(rawAction) ? rawAction : null;
  const query = action ? `?action=${encodeURIComponent(action)}` : '';

  const [actions, first] = await Promise.all([
    api<{ data: string[] }>('/admin/audit/actions').then((r) => r.data),
    api<{ data: AuditLogRow[]; page: AuditPage }>(`/admin/audit${query}`),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Nhật ký"
        description="Các thao tác quản trị: duyệt, đổi vai trò, tạm khóa tài khoản, cập nhật danh sách email (chỉ ghi số lượng) và đồng bộ, publish nội dung. Mới nhất ở trên."
      />

      <section className="surface rounded-xl p-5">
        {/* A plain GET form: filtering works without JavaScript and the URL can be shared. */}
        <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
          <label htmlFor="action" className="text-sm font-medium">
            Hành động
          </label>
          <select
            id="action"
            name="action"
            defaultValue={action ?? ''}
            className="field bg-[var(--bg)] px-3 py-1.5"
          >
            <option value="">Tất cả</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {actionLabel(a)}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" size="sm">
            Lọc
          </Button>
        </form>
        {/* key: a new filter starts a new list instead of keeping the old "Xem thêm" pages */}
        <AuditTable
          key={action ?? 'all'}
          initialRows={first.data}
          initialCursor={first.page.nextCursor}
          action={action}
        />
      </section>
    </section>
  );
}
