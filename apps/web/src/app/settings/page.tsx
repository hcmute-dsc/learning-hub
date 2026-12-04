import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  DiscordLink,
  Me,
  MyCertificate,
  NotificationSettings,
  SpacedReviewSettings,
} from '@hub/shared';
import { CertificateVisibility } from '@/components/certificate/CertificateVisibility';
import { AskAiToggle } from '@/components/settings/AskAiToggle';
import { AchievementsToggle } from '@/components/settings/AchievementsToggle';
import { DiscordLinkPanel } from '@/components/settings/DiscordLinkPanel';
import { parseDiscordResult } from '@/components/settings/discord-link';
import { EmailDigestToggle } from '@/components/settings/EmailDigestToggle';
import { LeaderboardToggle } from '@/components/settings/LeaderboardToggle';
import { ProfileForm } from '@/components/settings/ProfileForm';
import { StudyRemindersToggle } from '@/components/settings/StudyRemindersToggle';
import { SpacedReviewToggle } from '@/components/settings/SpacedReviewToggle';
import { ThemePicker } from '@/components/settings/ThemePicker';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Cài đặt' };

/** Personal settings: what other members see on the profile, the color scheme, the email digest. */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ discord?: string | string[] }>;
}) {
  const discordResult = parseDiscordResult((await searchParams).discord);
  const [
    { data: me },
    { data: certificates },
    { data: notify },
    { data: discord },
    { data: review },
  ] = await Promise.all([
    api<{ data: Me }>('/auth/me'),
    api<{ data: MyCertificate[] }>('/me/certificates'),
    api<{ data: NotificationSettings }>('/me/notifications/settings'),
    api<{ data: DiscordLink }>('/me/discord'),
    api<{ data: SpacedReviewSettings }>('/me/spaced-review/settings'),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Cài đặt"
        description="Hồ sơ, chứng nhận và cách Learning Hub hiển thị."
        actions={
          <ButtonLink href={`/u/${me.githubLogin}`} variant="secondary" size="sm">
            Xem hồ sơ của bạn
            <Icon name="next" size="sm" />
          </ButtonLink>
        }
      />

      <section aria-labelledby="profile-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="profile-heading" className="text-lg font-semibold">
          Hồ sơ
        </h2>
        <p className="muted mt-1 text-sm">
          Thành viên CLB đã đăng nhập xem được tên, giới thiệu và tiến độ học của bạn. Email không
          bao giờ hiện trên hồ sơ.
        </p>
        <ProfileForm displayName={me.displayName} bio={me.bio} />
      </section>

      <p className="muted text-sm">Các tùy chọn bên dưới được lưu ngay khi bạn bấm.</p>

      <section aria-labelledby="certificates-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="certificates-heading" className="text-lg font-semibold">
          Chứng nhận
        </h2>
        <p className="muted mt-1 text-sm">
          Hoàn thành mọi bài học và bài tập của một lộ trình để nhận chứng nhận có link xác minh. Ẩn
          khỏi hồ sơ thì thành viên khác không thấy trên hồ sơ của bạn, nhưng link bạn đã gửi vẫn mở
          được.
        </p>
        {certificates.length === 0 ? (
          <p className="muted mt-3 text-sm italic">Bạn chưa có chứng nhận nào.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {certificates.map((c) => (
              <li key={c.code}>
                <CertificateVisibility certificate={c} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="theme-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="theme-heading" className="text-lg font-semibold">
          Giao diện
        </h2>
        <p className="muted mt-1 text-sm">Lưu theo tài khoản, nên dùng được trên mọi thiết bị.</p>
        <ThemePicker theme={me.theme} />
      </section>

      <section aria-labelledby="achievements-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="achievements-heading" className="text-lg font-semibold">
          Huy hiệu và chuỗi ngày học
        </h2>
        <p className="muted mt-1 text-sm">Một chút động lực nhẹ nhàng, không điểm số.</p>
        <AchievementsToggle show={me.showAchievements} />
      </section>

      <section aria-labelledby="ask-ai-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="ask-ai-heading" className="text-lg font-semibold">
          Hỏi AI
        </h2>
        <p className="muted mt-1 text-sm">
          Gặp đoạn code hay khái niệm khó hiểu, bạn hỏi ChatGPT, Claude hoặc Gemini ngay từ bài học.
          Hub không lưu câu hỏi của bạn.
        </p>
        <AskAiToggle />
      </section>

      <section
        id="spaced-review"
        aria-labelledby="spaced-review-heading"
        className="surface scroll-mt-20 rounded-2xl p-5 sm:p-6"
      >
        <h2 id="spaced-review-heading" className="text-lg font-semibold">
          Ôn tập 5 phút
        </h2>
        <p className="muted mt-1 text-sm">
          Thẻ ôn thuật ngữ và câu quiz của bài bạn đã học, lặp lại sau 1, 3, 7, 21 ngày. Không tính
          vào bảng xếp hạng.
        </p>
        <SpacedReviewToggle enabled={review.enabled} />
      </section>

      <section aria-labelledby="leaderboard-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="leaderboard-heading" className="text-lg font-semibold">
          Bảng xếp hạng
        </h2>
        <p className="muted mt-1 text-sm">
          <Link href="/leaderboard" className="text-brand hover:underline">
            Bảng xếp hạng học kỳ
          </Link>{' '}
          chỉ hiện người tự bật, mặc định tắt. Không tính tốc độ, sang kỳ mới bắt đầu lại.
        </p>
        <LeaderboardToggle optedIn={me.leaderboardOptIn} />
      </section>

      <section
        id="discord"
        aria-labelledby="discord-heading"
        className="surface scroll-mt-20 rounded-2xl p-5 sm:p-6"
      >
        <h2 id="discord-heading" className="text-lg font-semibold">
          Discord
        </h2>
        <p className="muted mt-1 text-sm">
          Kết nối để được tag tên khi bạn lọt top 5 tuần trên Discord CLB. Hub chỉ đọc ID và tên
          Discord của bạn.
        </p>
        <DiscordLinkPanel link={discord} result={discordResult} />
      </section>

      <section aria-labelledby="notify-heading" className="surface rounded-2xl p-5 sm:p-6">
        <h2 id="notify-heading" className="text-lg font-semibold">
          Thông báo
        </h2>
        <p className="muted mt-1 text-sm">
          Biểu tượng chuông trên thanh trên cùng báo khi mentor review bài của bạn, khi có bài chờ
          review (mentor và admin), khi có lộ trình mới và khi bạn ngừng học vài hôm. Email là tùy
          chọn, mặc định tắt.
        </p>
        <EmailDigestToggle settings={notify} />
        <StudyRemindersToggle on={me.studyReminders} />
      </section>
    </div>
  );
}
