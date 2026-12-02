import type { ErrorCode } from '@hub/shared';

const NOT_FOUND_VI: Record<string, string> = {
  submission: 'bài nộp',
  user: 'người dùng',
  member: 'thành viên',
  review: 'lượt review',
  track: 'lộ trình',
  lesson: 'bài học',
  exercise: 'bài tập',
  cohort: 'đợt học',
  certificate: 'chứng nhận',
  question: 'câu hỏi',
  answer: 'câu trả lời',
  report: 'báo lỗi',
  entry: 'dự án',
  notification: 'thông báo',
  application: 'đơn đăng ký',
  bundle: 'gói tài liệu',
  file: 'tệp',
};

function hasVietnamese(text: string): boolean {
  return /[À-ỹđĐ]/u.test(text);
}

function notFoundMessage(what: string): string {
  const mapped = NOT_FOUND_VI[what.trim().toLowerCase()];
  if (mapped) return `Không tìm thấy ${mapped}.`;
  if (hasVietnamese(what)) return `Không tìm thấy ${what}.`;
  return 'Không tìm thấy nội dung này.';
}

/**
 * Business error with a stable code. Thrown by services, mapped to problem+json
 * by ProblemDetailsFilter. Never put secrets or internal details in `detail`.
 */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly errors?: { path: string; message: string }[],
  ) {
    super(message);
  }

  static notFound(what: string): DomainError {
    return new DomainError('NOT_FOUND', 404, notFoundMessage(what));
  }

  static conflict(message: string): DomainError {
    return new DomainError('CONFLICT', 409, message);
  }

  static forbidden(message = 'Bạn không có quyền thực hiện thao tác này.'): DomainError {
    return new DomainError('FORBIDDEN', 403, message);
  }

  static unauthenticated(): DomainError {
    return new DomainError(
      'UNAUTHENTICATED',
      401,
      'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
    );
  }

  static accountPending(): DomainError {
    return new DomainError(
      'ACCOUNT_PENDING',
      403,
      'Tài khoản của bạn đang chờ Ban chủ nhiệm duyệt.',
    );
  }
}
