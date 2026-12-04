/**
 * The icon vocabulary of the hub (DESIGN-SYSTEM.md, learning-hub#236). Each name has ONE
 * meaning and ONE lucide icon, so an icon never has to be guessed (the old 🛠️ meant
 * "bài tập", "Quản trị" and "báo lỗi" at once). Need a new meaning? Add a row here and
 * in Icon.tsx; never reuse an icon for something else. Emoji are only for achievements.
 */
export const ICON_MEANINGS = {
  // Learning
  track: { lucide: 'Route', meaning: 'Lộ trình' },
  roadmap: { lucide: 'MapIcon', meaning: 'Bản đồ học' },
  lesson: { lucide: 'BookOpen', meaning: 'Bài học' },
  exercise: { lucide: 'Wrench', meaning: 'Bài tập' },
  quiz: { lucide: 'ListChecks', meaning: 'Quiz' },
  project: { lucide: 'FolderGit2', meaning: 'Dự án, trưng bày' },
  hint: { lucide: 'Lightbulb', meaning: 'Gợi ý' },
  locked: { lucide: 'Lock', meaning: 'Đang khóa' },
  done: { lucide: 'CircleCheck', meaning: 'Hoàn thành' },
  duration: { lucide: 'Clock', meaning: 'Thời lượng' },
  level: { lucide: 'Gauge', meaning: 'Trình độ' },
  streak: { lucide: 'Flame', meaning: 'Chuỗi ngày học' },
  goal: { lucide: 'Target', meaning: 'Mục tiêu tuần' },
  spacedReview: { lucide: 'Brain', meaning: 'Ôn tập 5 phút' },
  calendar: { lucide: 'Calendar', meaning: 'Đợt học, ngày có học' },
  glossary: { lucide: 'BookA', meaning: 'Từ vựng, thuật ngữ' },
  askAi: {
    lucide: 'MessageCircleQuestionMark',
    meaning: 'Hỏi AI (ChatGPT, Claude, Gemini, ngoài Hub)',
  },
  pending: { lucide: 'Hourglass', meaning: 'Đang chờ, sắp có' },
  inReview: { lucide: 'Eye', meaning: 'Chờ mentor xem' },
  // People and community
  review: { lucide: 'MessageSquareText', meaning: 'Review, nhận xét của mentor' },
  comment: { lucide: 'MessageCircle', meaning: 'Trao đổi' },
  mentoring: { lucide: 'Handshake', meaning: 'Mentoring' },
  mentorPath: { lucide: 'GraduationCap', meaning: 'Lộ trình lên mentor, tập sự' },
  peerReview: { lucide: 'Users', meaning: 'Góp ý chéo' },
  qa: { lucide: 'MessagesSquare', meaning: 'Hỏi đáp' },
  leaderboard: { lucide: 'Trophy', meaning: 'Bảng xếp hạng' },
  medal: { lucide: 'Medal', meaning: 'Huy chương xếp hạng' },
  certificate: { lucide: 'Award', meaning: 'Chứng nhận' },
  member: { lucide: 'User', meaning: 'Thành viên, hồ sơ' },
  thanks: { lucide: 'Heart', meaning: 'Lời cảm ơn' },
  praise: { lucide: 'Star', meaning: 'Khen bài làm tốt' },
  helpful: { lucide: 'ThumbsUp', meaning: 'Hữu ích' },
  pullRequest: { lucide: 'GitPullRequest', meaning: 'Pull request, đóng góp' },
  code: { lucide: 'Code2', meaning: 'Mã nguồn, lập trình' },
  bug: { lucide: 'Bug', meaning: 'Lỗi phần mềm' },
  docs: { lucide: 'FileText', meaning: 'Tài liệu, đặc tả' },
  game: { lucide: 'Gamepad2', meaning: 'Trò chơi, sự kiện' },
  // Site
  dashboard: { lucide: 'LayoutDashboard', meaning: 'Bảng điều khiển' },
  admin: { lucide: 'Settings2', meaning: 'Quản trị' },
  settings: { lucide: 'SlidersHorizontal', meaning: 'Cài đặt tài khoản' },
  themeSystem: { lucide: 'Monitor', meaning: 'Giao diện theo thiết bị' },
  themeLight: { lucide: 'Sun', meaning: 'Giao diện sáng' },
  themeDark: { lucide: 'Moon', meaning: 'Giao diện tối' },
  notification: { lucide: 'Bell', meaning: 'Thông báo' },
  mail: { lucide: 'Mail', meaning: 'Email' },
  report: { lucide: 'Flag', meaning: 'Báo lỗi nội dung' },
  hidden: { lucide: 'EyeOff', meaning: 'Ẩn, đang che' },
  // Feedback
  info: { lucide: 'Info', meaning: 'Thông tin' },
  warning: { lucide: 'TriangleAlert', meaning: 'Cảnh báo, cần chú ý' },
  error: { lucide: 'CircleAlert', meaning: 'Lỗi' },
  check: { lucide: 'Check', meaning: 'Đã lưu, đã chọn' },
  loading: { lucide: 'LoaderCircle', meaning: 'Đang tải' },
  empty: { lucide: 'Inbox', meaning: 'Chưa có gì (empty state)' },
  // Actions
  search: { lucide: 'Search', meaning: 'Tìm' },
  filter: { lucide: 'ListFilter', meaning: 'Lọc' },
  add: { lucide: 'Plus', meaning: 'Thêm, tạo' },
  edit: { lucide: 'Pencil', meaning: 'Sửa' },
  delete: { lucide: 'Trash2', meaning: 'Xóa, gỡ' },
  close: { lucide: 'X', meaning: 'Đóng, bỏ' },
  copy: { lucide: 'Copy', meaning: 'Chép' },
  link: { lucide: 'Link2', meaning: 'Liên kết' },
  print: { lucide: 'Printer', meaning: 'In, lưu PDF' },
  download: { lucide: 'Download', meaning: 'Tải xuống' },
  image: { lucide: 'Image', meaning: 'Hình ảnh, đa phương tiện' },
  website: { lucide: 'Globe', meaning: 'Trang demo' },
  external: { lucide: 'ExternalLink', meaning: 'Mở trang ngoài Hub' },
  next: { lucide: 'ArrowRight', meaning: 'Đi tiếp, xem thêm' },
  back: { lucide: 'ArrowLeft', meaning: 'Quay lại' },
  expand: { lucide: 'ChevronDown', meaning: 'Mở rộng, menu' },
} as const;

export type IconName = keyof typeof ICON_MEANINGS;

export const ICON_NAMES = Object.keys(ICON_MEANINGS) as IconName[];

/** Size of an icon next to text: sm = text-xs/sm, md = body text, lg = empty state. */
export const ICON_SIZE = { sm: 'size-4', md: 'size-5', lg: 'size-8' } as const;
export type IconSize = keyof typeof ICON_SIZE;
