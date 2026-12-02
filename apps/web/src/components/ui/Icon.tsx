import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  Flame,
  FolderGit2,
  Gauge,
  Handshake,
  Inbox,
  Info,
  Lightbulb,
  ListChecks,
  ListFilter,
  LoaderCircle,
  Lock,
  MapIcon,
  MessageSquareText,
  MessagesSquare,
  Pencil,
  Plus,
  Route,
  Search,
  Settings2,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Trophy,
  User,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cx } from './cx';
import { ICON_SIZE, type IconName, type IconSize } from './icon-meanings';

/** name → lucide icon. Keep in step with icon-meanings.ts (a test compares the two). */
const ICONS: Record<IconName, LucideIcon> = {
  track: Route,
  roadmap: MapIcon,
  lesson: BookOpen,
  exercise: Wrench,
  quiz: ListChecks,
  project: FolderGit2,
  hint: Lightbulb,
  locked: Lock,
  done: CircleCheck,
  duration: Clock,
  level: Gauge,
  streak: Flame,
  review: MessageSquareText,
  mentoring: Handshake,
  qa: MessagesSquare,
  leaderboard: Trophy,
  certificate: Award,
  member: User,
  admin: Settings2,
  settings: SlidersHorizontal,
  notification: Bell,
  report: Flag,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
  check: Check,
  loading: LoaderCircle,
  empty: Inbox,
  search: Search,
  filter: ListFilter,
  add: Plus,
  edit: Pencil,
  delete: Trash2,
  close: X,
  copy: Copy,
  external: ExternalLink,
  next: ArrowRight,
  back: ArrowLeft,
  expand: ChevronDown,
};

/**
 * A line icon from the fixed map (icon-meanings.ts). Decorative by default
 * (`aria-hidden`): the text next to it carries the meaning. Pass `label` only for an
 * icon that stands alone, e.g. the bell button; then it is announced as an image.
 * Colour comes from the text (`currentColor`), so put `text-success` etc. on a parent.
 */
export function Icon({
  name,
  size = 'md',
  label,
  className,
}: {
  name: IconName;
  size?: IconSize;
  label?: string;
  className?: string;
}) {
  const Svg = ICONS[name];
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <Svg
      {...a11y}
      focusable={false}
      strokeWidth={2}
      className={cx('shrink-0', ICON_SIZE[size], name === 'loading' && 'animate-spin', className)}
    />
  );
}
