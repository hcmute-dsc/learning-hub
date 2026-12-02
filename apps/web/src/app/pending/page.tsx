import type { Metadata } from 'next';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/button-styles';
import { CLUB_LINKS } from '@/lib/club';

export const metadata: Metadata = { title: 'Đang chờ duyệt' };

export default function PendingPage() {
  return (
    <section className="surface mx-auto max-w-md rounded-2xl p-8 text-center">
      <span
        aria-hidden
        className="mx-auto inline-grid size-14 place-items-center rounded-2xl border border-warning-line bg-warning-soft text-warning"
      >
        <Icon name="pending" size="lg" />
      </span>
      <h1 className="mt-4 text-2xl font-bold">Tài khoản đang chờ duyệt</h1>
      <p className="muted mt-2 text-sm leading-relaxed">
        Chưa có email nào trên tài khoản GitHub của bạn khớp với danh sách thành viên CLB. Nếu bạn
        đăng ký CLB bằng email khác (ví dụ email trường), hãy thêm email đó vào GitHub, xác minh,
        rồi đăng nhập lại. Hoặc nhắn Ban chủ nhiệm để được duyệt.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        <a
          href={CLUB_LINKS.githubEmails}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ variant: 'primary', block: true })}
        >
          Mở GitHub → Emails
          <Icon name="external" size="sm" />
        </a>

        <form action="/logout?next=/login" method="post">
          <Button type="submit" variant="secondary" block>
            Đăng nhập lại
          </Button>
        </form>

        <a
          href={CLUB_LINKS.discord}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ variant: 'secondary', block: true })}
        >
          Nhắn Ban chủ nhiệm trên Discord
          <Icon name="external" size="sm" />
        </a>
      </div>
    </section>
  );
}
