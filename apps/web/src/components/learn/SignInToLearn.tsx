import Link from 'next/link';
import { loginHref } from '@/lib/login-href';
import { CTA_CLASS, CtaArrow } from './TrackCta';

/**
 * The track page's call to action for visitors who are not signed in (learning-hub#165):
 * like a course page, the overview is open, and learning starts after GitHub sign-in,
 * which comes back to this track. Members get EnrollButton instead.
 */
export function SignInToLearn({ returnTo }: { returnTo: string }) {
  return (
    <div>
      <Link href={loginHref(returnTo)} prefetch={false} className={CTA_CLASS}>
        Đăng nhập để học
        <CtaArrow />
      </Link>
      <p className="muted mt-2 text-sm">
        Dành cho thành viên HCMUTE DSC: đăng nhập bằng GitHub để ghi danh và lưu tiến độ.
      </p>
    </div>
  );
}
