import {
  CONTENT_REPORT_STATUS_LABEL,
  REPORT_NO_COHORT,
  type AuditLogRow,
  type ContentReportStatus,
  type Role,
} from '@hub/shared';
import { ROLE_LABEL } from '@/components/profile/profile';
import { formatWeekId } from '@/lib/format';
import { STATUS_LABEL } from './account-filter';
import { shortSha, VERSION_STATUS_LABEL } from './content-version';

/** Pure helpers for /admin/audit (tested in audit-format.test.ts). */

/**
 * Vietnamese names of the actions audit.listener.ts writes. Actions added later by
 * other modules still show, as their code, until a label is added here.
 */
const ACTION_LABEL: Record<string, string> = {
  'user.register': 'Tài khoản mới',
  'user.approve': 'Duyệt tài khoản',
  'user.suspend': 'Tạm khóa tài khoản',
  'user.reactivate': 'Mở khóa tài khoản',
  'user.discord_link': 'Kết nối Discord',
  'user.discord_unlink': 'Huỷ kết nối Discord',
  'leaderboard.post': 'Đăng bảng xếp hạng tuần',
  'leaderboard.update': 'Cập nhật bảng xếp hạng tuần',
  'club_digest.post': 'Đăng bản tin tuần',
  'club_digest.update': 'Cập nhật bản tin tuần',
  'role.set': 'Đổi vai trò',
  'approved_emails.update': 'Cập nhật danh sách email',
  'content.sync': 'Đồng bộ nội dung',
  'content.publish': 'Publish nội dung',
  'content.reject': 'Từ chối nội dung',
  'review.complete': 'Hoàn thành review',
  'review.praise': 'Khen bài',
  'review.unpraise': 'Bỏ khen bài',
  'certificate.revoke': 'Thu hồi chứng nhận',
  'report.export': 'Xuất báo cáo CSV',
  'content_report.status': 'Xử lý báo lỗi nội dung',
  'content_report.issue': 'Tạo issue từ báo lỗi',
  'mentor.track_assign': 'Giao mentor phụ trách track',
  'mentor.track_end': 'Thôi giao mentor phụ trách track',
  'mentor.assign': 'Gán mentor cho mentee',
  'mentor.unassign': 'Bỏ mentor của mentee',
  'mentor.trainee_end': 'Kết thúc Mentor tập sự',
  'mentor_application.approve': 'Duyệt đơn làm mentor',
  'mentor_application.reject': 'Từ chối đơn làm mentor',
  'cohort.create': 'Tạo đợt học',
  'cohort.update': 'Sửa đợt học',
  'cohort.delete': 'Xoá đợt học',
  'qa.hide': 'Ẩn bài hỏi đáp',
  'qa.unhide': 'Hiện lại bài hỏi đáp',
  'qa.report': 'Báo cáo bài hỏi đáp',
  'qa.report_resolve': 'Xử lý báo cáo hỏi đáp',
  'showcase.remove': 'Gỡ dự án khỏi trang trưng bày',
  'peer_review.report': 'Báo cáo góp ý chéo',
  'peer_review.hide': 'Ẩn góp ý chéo',
  'peer_review.unhide': 'Hiện lại góp ý chéo',
  'peer_review.dismiss': 'Giữ góp ý chéo, đóng báo cáo',
};

/** Mentor review outcomes (E7, written by AuditListener.onReviewCompleted). */
const REVIEW_OUTCOME_LABEL: Record<string, string> = {
  approved: 'Đạt',
  changes_requested: 'Cần sửa',
};

export const actionLabel = (action: string) => ACTION_LABEL[action] ?? action;

const APPROVAL_REASON: Record<string, string> = {
  approved_email: 'email có trong danh sách CLB',
  bootstrap_admin: 'admin đầu tiên',
  org_member: 'thành viên GitHub org',
  manual: 'duyệt tay',
};

const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function roleList(v: unknown): string {
  if (!Array.isArray(v)) return '—';
  const labels = v
    .filter((r): r is Role => typeof r === 'string' && r in ROLE_LABEL)
    .map((r) => ROLE_LABEL[r]);
  return labels.length ? labels.join(', ') : '—';
}

const statusLabel = (v: unknown) =>
  STATUS_LABEL[str(v) as keyof typeof STATUS_LABEL] ?? (str(v) || '—');

/**
 * One line that says what changed, from the metadata. The audit log stores counts
 * only for the email list (SECURITY §1), so there is never an address to show.
 */
export function describeAudit(row: Pick<AuditLogRow, 'action' | 'metadata'>): string {
  const m = row.metadata;
  switch (row.action) {
    case 'role.set':
      return 'previousRoles' in m
        ? `${roleList(m.previousRoles)} → ${roleList(m.roles)}`
        : `Vai trò: ${roleList(m.roles)}`;
    case 'user.register':
      return `${statusLabel(m.status)}${m.reason ? ` (${APPROVAL_REASON[str(m.reason)] ?? str(m.reason)})` : ''}`;
    case 'user.approve':
      return APPROVAL_REASON[str(m.reason)] ?? str(m.reason);
    case 'user.suspend':
      return m.previousStatus ? `Trước đó: ${statusLabel(m.previousStatus)}` : '';
    case 'user.discord_link':
    case 'user.discord_unlink':
      return `Discord: ${str(m.discordUsername) || '—'}`;
    case 'leaderboard.post':
    case 'leaderboard.update':
      return `${num(m.members)} thành viên trong bài`;
    case 'club_digest.post':
    case 'club_digest.update':
      return `${num(m.members)} thành viên được nêu tên, ẩn ${num(m.hidden)}`;
    case 'approved_emails.update':
      return `${str(m.mode) === 'replace' ? 'Thay toàn bộ' : 'Thêm'}: ${num(m.submitted)} email gửi lên, tổng ${num(m.total)}, kích hoạt ${num(m.activated)} tài khoản`;
    case 'content.sync': {
      const status = VERSION_STATUS_LABEL[str(m.status) as keyof typeof VERSION_STATUS_LABEL];
      return `Commit ${shortSha(str(m.commitSha))}${status ? ` → ${status}` : ''}`;
    }
    case 'content.publish':
    case 'content.reject':
      return `Commit ${shortSha(str(m.commitSha))}`;
    case 'review.complete':
      return `Kết luận: ${REVIEW_OUTCOME_LABEL[str(m.outcome)] ?? (str(m.outcome) || '—')}`;
    case 'review.praise':
      return 'Bài được nêu trong bản tin tuần (nếu thành viên bật bảng xếp hạng)';
    case 'review.unpraise':
      return 'Bài không còn trong mục “Được mentor khen”';
    case 'certificate.revoke':
      return `Lộ trình ${str(m.trackSlug) || '—'}: ${str(m.reason) || 'không ghi lý do'}`;
    case 'report.export':
      return describeReportExport(m);
    case 'content_report.status':
      return `${str(m.trackSlug) || '—'}: ${reportStatus(m.from)} → ${reportStatus(m.to)}`;
    case 'content_report.issue':
      return `${str(m.trackSlug) || '—'}: ${str(m.issueUrl) || '—'}`;
    case 'mentor.track_assign':
      return `@${str(m.mentorLogin) || '—'} · ${str(m.track) || '—'}${traineeSuffix(m)}`;
    case 'mentor.track_end':
    case 'mentor.trainee_end':
      return `@${str(m.mentorLogin) || '—'} · ${str(m.track) || '—'}`;
    case 'mentor_application.approve':
      return `@${str(m.applicantLogin) || '—'} · ${str(m.track) || '—'}${traineeSuffix(m)}`;
    case 'mentor_application.reject':
      return `@${str(m.applicantLogin) || '—'} · ${str(m.track) || '—'}${str(m.note) ? `: ${str(m.note)}` : ''}`;
    case 'mentor.assign':
    case 'mentor.unassign':
      return describeMenteeMentor(m);
    case 'cohort.create':
    case 'cohort.update':
    case 'cohort.delete':
      return `${str(m.trackSlug) || '—'} · ${str(m.code) || '—'}: ${str(m.startsOn)} → ${str(m.endsOn)}, ${num(m.milestones)} mốc`;
    case 'qa.hide':
    case 'qa.unhide':
    case 'qa.report':
      return `${str(m.trackSlug) || '—'}: ${qaEntity(m.entity)}`;
    case 'qa.report_resolve':
      return `${str(m.trackSlug) || '—'}: ${qaEntity(m.entity)}, ${str(m.outcome) === 'hidden' ? 'ẩn bài' : 'giữ bài'}, đóng ${num(m.reports)} báo cáo`;
    case 'showcase.remove':
      return `@${str(m.ownerLogin) || '—'} · ${str(m.track) || '—'}`;
    // Ids only (learning-hub#142): the advice and the reason stay on the review page.
    case 'peer_review.report':
      return m.withReason ? 'Có ghi lý do' : 'Không ghi lý do';
    case 'peer_review.hide':
    case 'peer_review.unhide':
    case 'peer_review.dismiss':
      return '';
    default:
      return Object.keys(m).length ? JSON.stringify(m) : '';
  }
}

/** ", tập sự (hướng dẫn @binh)" for a new mentor in their first term (learning-hub#143) */
function traineeSuffix(m: Record<string, unknown>): string {
  if (!m.trainee) return '';
  return str(m.guideLogin) ? `, tập sự (hướng dẫn @${str(m.guideLogin)})` : ', tập sự';
}

/** "@mentee · git-basics: @old → @new" ("chưa có" when there was no mentor before or after) */
function describeMenteeMentor(m: Record<string, unknown>): string {
  const who = (v: unknown) => (str(v) ? `@${str(v)}` : 'chưa có');
  return `@${str(m.menteeLogin) || '—'} · ${str(m.track) || '—'}: ${who(m.previousMentorLogin)} → ${who(m.mentorLogin)}`;
}

const qaEntity = (v: unknown) => (str(v) === 'answer' ? 'câu trả lời' : 'câu hỏi');

const reportStatus = (v: unknown) =>
  CONTENT_REPORT_STATUS_LABEL[str(v) as ContentReportStatus] ?? (str(v) || '—');

/** "Bảng thành viên, 2026-11-23 → 2026-11-29, track sql-30-days, đợt sql-2026, 21 dòng, ẩn danh" */
function describeReportExport(m: Record<string, unknown>): string {
  return [
    str(m.table) === 'summary' ? 'Bảng tổng hợp' : 'Bảng thành viên',
    `${str(m.from)} → ${str(m.to)}`,
    `track ${str(m.track) || 'tất cả'}`,
    m.cohort === REPORT_NO_COHORT ? 'chưa gắn đợt' : `đợt ${str(m.cohort) || 'tất cả'}`,
    `${num(m.rows)} dòng`,
    ...(m.anonymized === true ? ['ẩn danh'] : []),
  ].join(', ');
}

export interface AuditTargetView {
  label: string;
  href?: string;
  raw?: boolean;
}

/**
 * Trailing 6 characters of an entity id: UUIDv7 puts the millisecond timestamp at the
 * front, so rows written together share the same prefix and only differ at the tail.
 */
function shortEntityId(entityId: string): string {
  return entityId.replace(/-/g, '').slice(-6);
}

const withId = (label: string, entityId: string) => {
  const short = shortEntityId(entityId);
  return short ? `${label} #${short}` : label;
};

/**
 * Vietnamese label (and optional admin link) for the "Đối tượng" column of /admin/audit
 * when the row does not target a user account (learning-hub#225).
 */
export function auditTarget(
  row: Pick<AuditLogRow, 'entityType' | 'entityId' | 'metadata'>,
): AuditTargetView {
  const { entityType, entityId, metadata } = row;
  switch (entityType) {
    case 'content_version':
      return {
        label: 'Phiên bản nội dung',
        href: `/admin/content/versions/${encodeURIComponent(entityId)}`,
      };
    case 'approved_emails':
      return { label: 'Danh sách email' };
    case 'certificate':
      return { label: withId('Chứng nhận', entityId) };
    case 'report':
      return { label: 'Báo cáo tiến độ', href: '/admin/reports' };
    case 'track_mentor':
      return { label: withId('Mentor phụ trách', entityId), href: '/admin/mentors' };
    case 'mentor_assignment':
      return { label: withId('Phân công mentor', entityId), href: '/admin/mentors' };
    case 'mentor_application':
      return { label: withId('Đơn làm mentor', entityId), href: '/admin/mentors' };
    case 'content_report': {
      const track = str(metadata.trackSlug);
      return {
        label: withId('Báo lỗi nội dung', entityId),
        href: track
          ? `/admin/content-reports?track=${encodeURIComponent(track)}`
          : '/admin/content-reports',
      };
    }
    case 'cohort': {
      const code = str(metadata.code);
      return {
        label: code ? `Đợt học ${code}` : withId('Đợt học', entityId),
        href: '/admin/cohorts',
      };
    }
    case 'leaderboard_week':
      return {
        label: `Bảng xếp hạng ${formatWeekId(entityId).toLowerCase()}`,
        href: '/admin/leaderboard',
      };
    case 'club_digest_week':
      return {
        label: `Bản tin ${formatWeekId(entityId).toLowerCase()}`,
        href: '/admin/leaderboard',
      };
    case 'review': {
      const subId = str(metadata.submissionId);
      return {
        label: withId('Review', entityId),
        ...(subId ? { href: `/reviews/${encodeURIComponent(subId)}` } : {}),
      };
    }
    case 'qa_question':
      return { label: withId('Câu hỏi', entityId), href: '/admin/qa' };
    case 'qa_answer':
      return { label: withId('Câu trả lời', entityId), href: '/admin/qa' };
    case 'peer_review':
      return { label: withId('Góp ý chéo', entityId) };
    case 'showcase_entry':
      return { label: withId('Dự án trưng bày', entityId) };
    default:
      return { label: `${entityType}/${shortEntityId(entityId)}`, raw: true };
  }
}
