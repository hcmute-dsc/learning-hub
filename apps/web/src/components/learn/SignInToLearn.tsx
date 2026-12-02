import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { loginHref } from '@/lib/login-href';

/**
 * The track page's call to action for visitors who are not signed in (learning-hub#165):
 * like a course page, the overview is open, and learning starts after GitHub sign-in,
 * which comes back to this track. Members get EnrollButton instead.
 */
export function SignInToLearn({ returnTo }: { returnTo: string }) {
  return (
    <div>
      <ButtonLink href={loginHref(returnTo)} prefetch={false} variant="primary">
        Đăng nhập để học
        <Icon name="next" size="sm" />
      </ButtonLink>
      <p className="muted mt-2 text-sm">
        Dành cho thành viên HCMUTE DSC: đăng nhập bằng GitHub để ghi danh và lưu tiến độ.
      </p>
    </div>
  );
}

/**
 * Shown on track pages when the visitor is signed in but waiting for approval (#244):
 * avoids looping them back through /login → /pending.
 */
export function PendingToLearn() {
  return (
    <Alert tone="warning" title="Tài khoản đang chờ duyệt">
      <p>
        Bạn đã đăng nhập nhưng tài khoản chưa được duyệt, nên chưa thể ghi danh lộ trình này. Hãy
        xác minh email CLB trên GitHub hoặc nhắn Ban chủ nhiệm.
      </p>
      <div className="mt-3">
        <ButtonLink href="/pending" variant="secondary" size="sm">
          Xem cách xử lý
          <Icon name="next" size="sm" />
        </ButtonLink>
      </div>
    </Alert>
  );
}
