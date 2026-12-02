import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import type { Me } from '@hub/shared';
import { PrimitivesShowcase } from '@/components/admin/PrimitivesShowcase';
import { ThemePreviewToggle } from '@/components/admin/ThemePreviewToggle';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { BUTTON_SIZES, BUTTON_VARIANTS } from '@/components/ui/button-styles';
import { EmptyState } from '@/components/ui/EmptyState';
import { controlClass } from '@/components/ui/form-field';
import { FormField } from '@/components/ui/FormField';
import { Icon } from '@/components/ui/Icon';
import { ICON_MEANINGS, ICON_NAMES } from '@/components/ui/icon-meanings';
import { PageHeader } from '@/components/ui/PageHeader';
import { TONES } from '@/components/ui/tone';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Giao diện' };

/** The four roles of each tone (globals.css); '' is the text colour. */
const ROLES = ['', '-soft', '-line', '-solid'] as const;

/**
 * /admin/ui (learning-hub#236): every token and component of components/ui, to check a
 * change in both themes before it spreads. Admin only and not in the tabs: it is a tool
 * for whoever codes the UI. The rules are in learning-hub-docs DESIGN-SYSTEM.md.
 */
export default async function AdminUiPage() {
  const { data: me } = await api<{ data: Me }>('/auth/me');
  if (!me.roles.includes('admin')) notFound();

  return (
    <section className="space-y-8">
      <PageHeader
        title="Giao diện"
        description="Token và component dùng chung (components/ui). Đổi theme để kiểm cả sáng lẫn tối; lựa chọn này không được lưu."
        actions={<ThemePreviewToggle />}
      />

      <Block title="Màu ngữ nghĩa">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TONES.map((tone) => (
            <div key={tone} className="surface rounded-2xl p-3">
              <p className="font-mono text-sm font-semibold">{tone}</p>
              <ul className="mt-2 grid grid-cols-4 gap-2">
                {ROLES.map((role) => (
                  <li key={role} className="text-center">
                    <span
                      className="block h-10 rounded-lg border border-[var(--border)]"
                      style={{ background: `var(--${tone}${role})` }}
                    />
                    <span className="muted mt-1 block font-mono text-xs">{role || 'text'}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Nút">
        {BUTTON_SIZES.map((size) => (
          <div key={size} className="flex flex-wrap items-center gap-2">
            {BUTTON_VARIANTS.map((variant) => (
              <Button key={variant} variant={variant} size={size}>
                {variant} {size}
              </Button>
            ))}
            <Button size={size} disabled>
              disabled
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/tracks" variant="secondary">
            <Icon name="track" size="sm" />
            ButtonLink
          </ButtonLink>
          <Button variant="secondary">
            <Icon name="filter" size="sm" />
            Lọc
          </Button>
        </div>
      </Block>

      <Block title="Badge">
        <div className="flex flex-wrap gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
          <Badge tone="success" icon="done">
            Hoàn thành
          </Badge>
          <Badge tone="warning" icon="warning">
            Quá hạn
          </Badge>
        </div>
      </Block>

      <Block title="Icon (tên → nghĩa cố định)">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ICON_NAMES.map((name) => (
            <li key={name} className="surface flex items-center gap-3 rounded-lg px-3 py-2 text-sm">
              <Icon name={name} />
              <span className="font-mono">{name}</span>
              <span className="muted ml-auto text-right">{ICON_MEANINGS[name].meaning}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Alert">
        <Alert tone="info" title="Đợt học mới bắt đầu ngày 07/12" />
        <Alert tone="success" title="Đã lưu hồ sơ" />
        <Alert tone="warning" title="Bài nộp quá hạn 2 ngày">
          Mentor vẫn review, nhưng bài không tính vào mốc của đợt.
        </Alert>
        <Alert tone="danger" title="Chưa gửi được câu hỏi">
          Kiểm tra kết nối rồi bấm Gửi lại.
        </Alert>
      </Block>

      <Block title="PageHeader và EmptyState">
        <div className="surface rounded-2xl p-4">
          <PageHeader
            title="Trưng bày dự án"
            description="Dự án cuối khóa đã được mentor duyệt."
            actions={<Button>Đăng dự án</Button>}
          />
        </div>
        <EmptyState
          icon="project"
          title="Chưa có dự án nào"
          description="Dự án cuối khóa được mentor duyệt sẽ hiện ở đây."
          action={
            <ButtonLink href="/tracks" variant="secondary">
              Xem các lộ trình
            </ButtonLink>
          }
        />
      </Block>

      <Block title="FormField">
        <div className="grid max-w-md gap-4">
          <FormField id="demo-name" label="Tên hiển thị" required>
            {(p) => <input {...p} className={controlClass()} defaultValue="Minh" />}
          </FormField>
          <FormField
            id="demo-code"
            label="Mã đợt"
            hint="Chữ thường, số và dấu gạch ngang. Không đổi được sau khi tạo."
            error="Mã đợt chỉ gồm chữ thường, số và dấu gạch ngang."
          >
            {(p) => <input {...p} className={controlClass(true)} defaultValue="Git Jam" />}
          </FormField>
        </div>
      </Block>

      <PrimitivesShowcase />
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
