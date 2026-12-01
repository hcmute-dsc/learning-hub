import type { NotificationType } from '@hub/shared';

/**
 * Text of one bell notification (learning-hub#49). Built once, when the row is written,
 * and stored in `notifications.payload`, so reading the bell needs no joins. Plain text:
 * React escapes it in the bell and the digest escapes it for HTML.
 */
export interface InboxPayload {
  title: string;
  body: string | null;
  /** a path inside the web app */
  link: string;
  /** a second, smaller link under the text, e.g. the mentor's profile (#136) */
  extra?: { label: string; link: string } | null;
}

export interface InboxNotice {
  type: NotificationType;
  payload: InboxPayload;
}

const MAX_TITLE = 120;

/** Content titles come from content repos; keep one line of reasonable length. */
export function oneLine(value: string, max = MAX_TITLE): string {
  const flat = value.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** To the member whose submission a mentor just reviewed. */
export function reviewCompletedNotice(info: {
  exerciseId: string;
  exerciseTitle: string;
  trackTitle: string;
  outcome: 'approved' | 'changes_requested';
}): InboxNotice {
  const exercise = oneLine(info.exerciseTitle);
  const title =
    info.outcome === 'approved' ? `Bài "${exercise}" đã đạt` : `Bài "${exercise}" cần sửa thêm`;
  const body =
    info.outcome === 'approved'
      ? `Mentor đã duyệt bài của bạn trong ${oneLine(info.trackTitle)}.`
      : `Mentor đã góp ý bài của bạn trong ${oneLine(info.trackTitle)}. Xem nhận xét rồi nộp lại nhé.`;
  return {
    type: 'review_completed',
    payload: { title, body, link: `/exercises/${info.exerciseId}` },
  };
}

/**
 * Where each side reads the conversation on a review (learning-hub#41): the member on
 * their exercise page, at the review card; the mentor on the review page.
 */
export function threadLink(
  forMember: boolean,
  info: { exerciseId: string; submissionId: string },
): string {
  return forMember
    ? `/exercises/${info.exerciseId}#review-${info.submissionId}`
    : `/review/${info.submissionId}`;
}

/**
 * A new message on a review, to the other side. No text from the message itself: the
 * bell and the digest email are not the place for a private conversation.
 */
export function reviewMessageNotice(info: {
  forMember: boolean;
  exerciseId: string;
  submissionId: string;
  exerciseTitle: string;
}): InboxNotice {
  const exercise = oneLine(info.exerciseTitle);
  return {
    type: 'review_message',
    payload: {
      title: info.forMember
        ? `Mentor trả lời về bài "${exercise}"`
        : `Thành viên hỏi lại về bài "${exercise}"`,
      body: 'Mở trao đổi dưới phần nhận xét để đọc và trả lời.',
      link: threadLink(info.forMember, info),
    },
  };
}

/** The member thanked the mentor; the note itself is read on the review page. */
export function reviewThanksNotice(info: {
  exerciseId: string;
  submissionId: string;
  exerciseTitle: string;
}): InboxNotice {
  return {
    type: 'review_thanks',
    payload: {
      title: `Bạn nhận được lời cảm ơn cho review bài "${oneLine(info.exerciseTitle)}"`,
      body: 'Bạn có thể chọn hiện lời cảm ơn này trên hồ sơ của mình.',
      link: threadLink(false, info),
    },
  };
}

/** To every mentor and admin: a project is waiting in the review queue. No member name (SECURITY §1). */
export function reviewRequestedNotice(info: {
  submissionId: string;
  exerciseTitle: string;
  trackTitle: string;
}): InboxNotice {
  return {
    type: 'review_requested',
    payload: {
      title: `Bài chờ review: ${oneLine(info.exerciseTitle)}`,
      body: oneLine(info.trackTitle),
      link: `/review/${info.submissionId}`,
    },
  };
}

/** To every active member: a whole new track went live. */
export function trackPublishedNotice(info: { slug: string; title: string }): InboxNotice {
  return {
    type: 'track_published',
    payload: {
      title: `Lộ trình mới: ${oneLine(info.title)}`,
      body: 'Vừa được mở trên Learning Hub. Vào xem và đăng ký nhé.',
      link: `/tracks/${encodeURIComponent(info.slug)}`,
    },
  };
}

/**
 * To the member whose content report was closed (learning-hub#121). Links to the page they
 * reported, so they see the fix; no staff note, which is for staff only.
 */
export function contentReportClosedNotice(info: {
  status: 'resolved' | 'dismissed';
  targetTitle: string;
  targetLink: string;
}): InboxNotice {
  const target = oneLine(info.targetTitle);
  return {
    type: 'content_report',
    payload:
      info.status === 'resolved'
        ? {
            title: `Lỗi bạn báo ở "${target}" đã được sửa`,
            body: 'Cảm ơn bạn đã báo. Bản sửa có trên trang sau lần cập nhật nội dung tới.',
            link: info.targetLink,
          }
        : {
            title: `Mentor đã xem lỗi bạn báo ở "${target}"`,
            body: 'Lần này nội dung được giữ nguyên. Nếu vẫn thấy sai, hỏi mentor trên Discord nhé.',
            link: info.targetLink,
          },
  };
}

/**
 * To the asker when someone else answers (#139). No answer text: under an exercise it can
 * hold the solution, and the page decides who may read it.
 */
export function qaReplyNotice(info: {
  answererLogin: string;
  targetTitle: string;
  link: string;
}): InboxNotice {
  return {
    type: 'qa_reply',
    payload: {
      title: `${oneLine(info.answererLogin, 40)} đã trả lời câu hỏi của bạn`,
      body: `Ở "${oneLine(info.targetTitle)}". Bấm để xem câu trả lời.`,
      link: info.link,
    },
  };
}

/**
 * To the member whose submission got peer advice (#142). Anonymous like the advice
 * itself, and no text from it: the bell and the digest email are not the place.
 */
export function peerReviewNotice(info: {
  exerciseId: string;
  submissionId: string;
  exerciseTitle: string;
}): InboxNotice {
  return {
    type: 'peer_review',
    payload: {
      title: `Một bạn cùng học góp ý bài "${oneLine(info.exerciseTitle)}"`,
      body: 'Góp ý chỉ để tham khảo, không thay kết quả review của mentor.',
      link: `/exercises/${info.exerciseId}#peer-${info.submissionId}`,
    },
  };
}

/**
 * To the member who applied to mentor a track (#143). The rejection note is read on their
 * profile card, not in the bell or the digest email.
 */
export function mentorApplicationNotice(p: {
  applicantLogin: string;
  trackTitle: string;
  outcome: 'approved' | 'rejected';
  trainee: boolean;
  guide: { login: string; name: string } | null;
}): InboxNotice {
  const track = oneLine(p.trackTitle);
  if (p.outcome === 'rejected') {
    return {
      type: 'mentor_application',
      payload: {
        title: `Đơn làm mentor "${track}" chưa được duyệt lần này`,
        body: 'Xem góp ý của admin ở hồ sơ của bạn. Bạn có thể đăng ký lại sau.',
        link: `/u/${encodeURIComponent(p.applicantLogin)}#mentor-path`,
      },
    };
  }
  const guide = p.guide ? `, có ${oneLine(p.guide.name, 60)} hướng dẫn` : '';
  const payload: InboxPayload = {
    title: `Bạn đã là mentor của "${track}"`,
    body: p.trainee
      ? `Kỳ đầu bạn là Mentor tập sự${guide}. Bài chờ review của track có trong hàng đợi review.`
      : 'Bài chờ review của track có trong hàng đợi review. Cảm ơn bạn đã giúp CLB.',
    link: '/review',
  };
  if (p.trainee && p.guide) {
    payload.extra = {
      label: `Hồ sơ mentor hướng dẫn ${oneLine(p.guide.name, 60)}`,
      link: `/u/${encodeURIComponent(p.guide.login)}`,
    };
  }
  return { type: 'mentor_application', payload };
}

/** One bell text and who receives it. */
export interface AddressedNotice {
  userId: string;
  notice: InboxNotice;
}

/**
 * Bell rows when an admin gives, changes or removes a mentee's mentor (#131):
 * the mentee, the new mentor and the previous mentor each get their own text. The admin
 * who did it gets nothing, even if they are one of them.
 */
export function mentorAssignmentNotices(p: {
  actorId: string;
  trackSlug: string;
  trackTitle: string;
  mentee: { id: string; login: string; name: string };
  mentor: { id: string; login: string; name: string } | null;
  previousMentor: { id: string; login: string; name: string } | null;
}): AddressedNotice[] {
  const track = oneLine(p.trackTitle);
  const trackLink = `/tracks/${encodeURIComponent(p.trackSlug)}`;
  const queueLink = `/review?${new URLSearchParams({ track: p.trackSlug, mentee: p.mentee.login })}`;
  const out: AddressedNotice[] = [];
  const add = (userId: string, title: string, body: string, link: string) =>
    out.push({ userId, notice: { type: 'mentor_assignment', payload: { title, body, link } } });

  if (p.mentor) {
    add(
      p.mentee.id,
      p.previousMentor
        ? `Mentor của bạn ở "${track}" đổi thành ${oneLine(p.mentor.name)}`
        : `Bạn có mentor ở "${track}": ${oneLine(p.mentor.name)}`,
      'Mentor sẽ theo dõi tiến độ và hỗ trợ bạn trong lộ trình này. Bấm để xem hồ sơ mentor.',
      `/u/${encodeURIComponent(p.mentor.login)}`,
    );
    add(
      p.mentor.id,
      `Bạn kèm thêm ${oneLine(p.mentee.name)} ở "${track}"`,
      'Bài nộp của mentee này có trong bộ lọc "Mentee của tôi" ở hàng đợi review.',
      queueLink,
    );
  } else {
    add(
      p.mentee.id,
      `Bạn tạm chưa có mentor ở "${track}"`,
      'Admin đã bỏ phân công mentor. Cần hỗ trợ thì hỏi trên Discord của CLB nhé.',
      trackLink,
    );
  }
  if (p.previousMentor && p.previousMentor.id !== p.mentor?.id) {
    add(
      p.previousMentor.id,
      `${oneLine(p.mentee.name)} không còn là mentee của bạn ở "${track}"`,
      'Admin đã đổi phân công mentor. Cảm ơn bạn đã kèm bạn ấy.',
      trackLink,
    );
  }
  return out.filter((n) => n.userId !== p.actorId);
}

/**
 * To a member with an unfinished track and no learning for 5 days (#136, reminder-rules.ts).
 * Links to the next item; the mentor, when there is one, gets a second link to their profile.
 */
export function studyReminderNotice(p: {
  trackTitle: string;
  next: { kind: 'lesson' | 'exercise'; id: string; title: string };
  leftInChapter: number;
  mentor: { login: string; name: string } | null;
}): InboxNotice {
  const left = p.leftInChapter > 0 ? `, còn ${p.leftInChapter} bài là xong chương` : '';
  const help = p.mentor ? ` Mentor ${oneLine(p.mentor.name)} có thể giúp bạn.` : '';
  const page = p.next.kind === 'lesson' ? 'lessons' : 'exercises';
  const payload: InboxPayload = {
    title: `Bạn đang ở bài "${oneLine(p.next.title)}" của ${oneLine(p.trackTitle)}${left}`,
    body: `Mấy hôm nay bạn chưa học. 15 phút hôm nay là đủ để quay lại nhịp.${help}`,
    link: `/${page}/${encodeURIComponent(p.next.id)}`,
  };
  if (p.mentor) {
    payload.extra = {
      label: `Hồ sơ mentor ${oneLine(p.mentor.name)}`,
      link: `/u/${encodeURIComponent(p.mentor.login)}`,
    };
  }
  return { type: 'study_reminder', payload };
}

/** Only single-slash paths: "//host" is protocol-relative and would leave the site. */
function isInternalPath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
}

/** Read a stored payload back; tolerant of rows written by an older version. */
export function readPayload(value: unknown): InboxPayload {
  const v = (value ?? {}) as Partial<Record<keyof InboxPayload, unknown>>;
  const payload: InboxPayload = {
    title: typeof v.title === 'string' ? v.title : 'Thông báo',
    body: typeof v.body === 'string' ? v.body : null,
    link: isInternalPath(v.link) ? v.link : '/dashboard',
  };
  const extra = (v.extra ?? null) as { label?: unknown; link?: unknown } | null;
  if (extra && typeof extra.label === 'string' && isInternalPath(extra.link)) {
    payload.extra = { label: extra.label, link: extra.link };
  }
  return payload;
}
