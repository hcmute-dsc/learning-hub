import type { Metadata } from 'next';
import { CardGrid, type CardItem } from '@/components/home/CardGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { CONTRIBUTE_LINKS } from '@/lib/contribute';
import { publicPageMetadata } from '@/lib/seo';

export const metadata: Metadata = publicPageMetadata({
  title: 'Đóng góp',
  description:
    'Cách đóng góp cho HCMUTE DSC Learning Hub: viết bài học, thêm lộ trình mới hoặc sửa code, tất cả qua pull request trên GitHub.',
  path: '/contribute',
});

const WAYS: CardItem[] = [
  {
    iconName: 'report',
    tone: 'brand',
    title: 'Báo lỗi nội dung',
    description:
      'Thấy lỗi chính tả, câu lệnh chạy sai hay đáp án nhầm? Bấm "Báo lỗi nội dung" ngay trên trang bài: chọn loại lỗi, ghi sai ở đâu. Mentor sẽ xem và báo lại cho bạn khi sửa xong.',
    link: { href: '/tracks', label: 'Chọn lộ trình' },
  },
  {
    iconName: 'pullRequest',
    tone: 'info',
    title: 'Tự sửa bằng pull request',
    description:
      'Quen Git rồi thì sửa thẳng trong repo của lộ trình: fork, sửa bài, rồi mở pull request theo hướng dẫn trong CONTRIBUTING.md của repo đó.',
    link: { href: CONTRIBUTE_LINKS.trackContributing, label: 'Hướng dẫn đóng góp bài' },
  },
  {
    iconName: 'project',
    tone: 'warning',
    title: 'Tìm repo của lộ trình',
    description: 'Mỗi lộ trình có một repo riêng trên GitHub. Xem danh sách repo của các lộ trình.',
    link: { href: CONTRIBUTE_LINKS.registryFile, label: 'Danh sách repo các lộ trình' },
  },
  {
    iconName: 'roadmap',
    tone: 'info',
    title: 'Đề xuất lộ trình mới',
    description:
      'Muốn viết C#, Java hay Git? Mở đề xuất, Ban chủ nhiệm tạo repo riêng từ template và cấp quyền cho bạn.',
    link: { href: CONTRIBUTE_LINKS.proposeTrack, label: 'Mở đề xuất' },
  },
  {
    iconName: 'code',
    tone: 'success',
    title: 'Đóng góp code',
    description:
      'Learning Hub là mã nguồn mở của CLB (NestJS + Next.js). Chọn một issue "good first issue": việc nhỏ, có hướng dẫn từng bước. Bình luận trong issue để nhận việc, rồi đọc CONTRIBUTING.md trước khi mở pull request.',
    link: { href: CONTRIBUTE_LINKS.goodFirstIssues, label: 'Việc cho người mới' },
  },
  {
    iconName: 'bug',
    tone: 'danger',
    title: 'Báo lỗi trang web',
    description:
      'Trang lỗi, nút không chạy, hiển thị sai trên điện thoại: báo để Ban kỹ thuật sửa.',
    link: { href: CONTRIBUTE_LINKS.appBug, label: 'Báo lỗi trang web' },
  },
  {
    iconName: 'docs',
    tone: 'neutral',
    title: 'Viết đúng định dạng',
    description:
      'Bài học là Markdown, bài tập là YAML. Đặc tả nội dung ghi từng trường và các lỗi hay gặp.',
    link: { href: CONTRIBUTE_LINKS.contentSpec, label: 'Đặc tả nội dung' },
  },
];

const STEPS: { title: string; text: string }[] = [
  {
    title: 'Có issue trước',
    text: 'Mỗi thay đổi gắn với một issue, để mọi người biết ai đang làm gì.',
  },
  {
    title: 'Mở pull request',
    text: 'Sửa trên nhánh riêng hoặc fork. CI tự kiểm tra định dạng bài.',
  },
  {
    title: 'Được review',
    text: 'Người phụ trách lộ trình đọc lại: kiến thức đúng, câu lệnh chạy được, dễ hiểu.',
  },
  {
    title: 'Lên trang',
    text: 'Sau khi merge, Ban chủ nhiệm publish bản mới; kênh Discord của CLB báo bài nào thay đổi.',
  },
];

/**
 * How to contribute (INFORMATION-ARCHITECTURE §10, learning-hub#28). Static and public,
 * so the footer link works before signing in; every link goes to the repo that owns that
 * kind of change (lib/contribute.ts).
 */
export default function ContributePage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Đóng góp"
        description="Bài học, bài tập và cả trang web này đều do thành viên CLB viết và review. Sửa một lỗi nhỏ cũng là đóng góp, và người học sau bạn sẽ được nhờ."
      />

      <CardGrid id="ways" title="Bạn có thể giúp gì" items={WAYS} layout="bento" />

      <section aria-labelledby="flow" className="mt-14">
        <h2 id="flow" className="text-center text-xl font-semibold sm:text-2xl">
          Một thay đổi đi từ đâu tới đâu
        </h2>
        <ol className="mx-auto mt-6 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="surface rounded-2xl p-5 shadow-sm">
              <span className="font-mono text-xs font-semibold text-brand">Bước {index + 1}</span>
              <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
              <p className="muted mt-1 text-sm">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="muted mx-auto mt-6 max-w-2xl text-center text-sm">
          Chi tiết: quy trình làm việc{' '}
          <a
            className="font-medium text-brand underline"
            href={CONTRIBUTE_LINKS.workflow}
            rel="noopener noreferrer"
          >
            WORKFLOW
          </a>
          , hướng dẫn{' '}
          <a
            className="font-medium text-brand underline"
            href={CONTRIBUTE_LINKS.newTrackGuide}
            rel="noopener noreferrer"
          >
            tạo lộ trình mới
          </a>{' '}
          và{' '}
          <a
            className="font-medium text-brand underline"
            href={CONTRIBUTE_LINKS.appContributing}
            rel="noopener noreferrer"
          >
            đóng góp code
          </a>
          .
        </p>
      </section>
    </div>
  );
}
