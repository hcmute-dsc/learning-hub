import { describe, expect, it } from 'vitest';
import { actionLabel, auditTarget, describeAudit } from './audit-format';

describe('actionLabel', () => {
  it('names known actions and falls back to the code', () => {
    expect(actionLabel('role.set')).toBe('Đổi vai trò');
    expect(actionLabel('review.complete')).toBe('Hoàn thành review');
    expect(actionLabel('something.new')).toBe('something.new');
  });
});

describe('describeAudit', () => {
  it('shows a role change as before → after', () => {
    expect(
      describeAudit({
        action: 'role.set',
        metadata: { previousRoles: ['member'], roles: ['member', 'mentor'] },
      }),
    ).toBe('Thành viên → Thành viên, Mentor');
  });

  it('still reads older role.set rows without previousRoles', () => {
    expect(describeAudit({ action: 'role.set', metadata: { roles: ['admin'] } })).toBe(
      'Vai trò: Ban chủ nhiệm',
    );
  });

  it('shows email list changes as counts only', () => {
    const text = describeAudit({
      action: 'approved_emails.update',
      metadata: { mode: 'append', submitted: 12, total: 40, activated: 2 },
    });
    expect(text).toBe('Thêm: 12 email gửi lên, tổng 40, kích hoạt 2 tài khoản');
    expect(text).not.toContain('@');
  });

  it('shortens commit SHAs', () => {
    expect(
      describeAudit({
        action: 'content.sync',
        metadata: { commitSha: 'abcdef0123456789', status: 'draft' },
      }),
    ).toBe('Commit abcdef0 → Bản nháp');
  });

  it('explains approvals and suspensions', () => {
    expect(describeAudit({ action: 'user.approve', metadata: { reason: 'manual' } })).toBe(
      'duyệt tay',
    );
    expect(describeAudit({ action: 'user.suspend', metadata: { previousStatus: 'active' } })).toBe(
      'Trước đó: Đang hoạt động',
    );
  });

  it('names praise given and taken back, without member ids', () => {
    expect(actionLabel('review.praise')).toBe('Khen bài');
    expect(actionLabel('review.unpraise')).toBe('Bỏ khen bài');
    const metadata = { submissionId: 's1', memberId: 'u1', reviewerId: 'm1' };
    const praise = describeAudit({ action: 'review.praise', metadata });
    expect(praise).toContain('bản tin tuần');
    expect(describeAudit({ action: 'review.unpraise', metadata })).toContain('Được mentor khen');
    for (const text of [praise, describeAudit({ action: 'review.unpraise', metadata })]) {
      expect(text).not.toContain('u1');
    }
  });

  it('shows a mentor review outcome without member ids', () => {
    const text = describeAudit({
      action: 'review.complete',
      metadata: { outcome: 'changes_requested', memberId: 'u1', submissionId: 's1' },
    });
    expect(text).toBe('Kết luận: Cần sửa');
  });

  it('shows the track and the reason of a revoked certificate', () => {
    expect(actionLabel('certificate.revoke')).toBe('Thu hồi chứng nhận');
    const text = describeAudit({
      action: 'certificate.revoke',
      metadata: { trackSlug: 'sql-30-days', reason: 'nộp bài của người khác', userId: 'u1' },
    });
    expect(text).toBe('Lộ trình sql-30-days: nộp bài của người khác');
  });

  it('prints unknown metadata as JSON, and nothing when empty', () => {
    expect(describeAudit({ action: 'x.y', metadata: { a: 1 } })).toBe('{"a":1}');
    expect(describeAudit({ action: 'user.reactivate', metadata: {} })).toBe('');
  });
  it('names the Discord account a member linked or unlinked', () => {
    expect(
      describeAudit({ action: 'user.discord_link', metadata: { discordUsername: 'an' } }),
    ).toBe('Discord: an');
    expect(describeAudit({ action: 'user.discord_unlink', metadata: {} })).toBe('Discord: —');
  });

  it('describes the weekly club digest actions (learning-hub#137)', () => {
    expect(describeAudit({ action: 'club_digest.post', metadata: { members: 4, hidden: 1 } })).toBe(
      '4 thành viên được nêu tên, ẩn 1',
    );
  });

  it('describes the weekly leaderboard post actions (learning-hub#83)', () => {
    expect(describeAudit({ action: 'leaderboard.update', metadata: { members: 3 } })).toBe(
      '3 thành viên trong bài',
    );
  });

  it('describes a report export without listing any member (learning-hub#34)', () => {
    const metadata = { table: 'members', from: '2026-11-23', to: '2026-11-29', rows: 21 };
    expect(
      describeAudit({
        action: 'report.export',
        metadata: { ...metadata, track: 'sql-30-days', cohort: 'sql-2026', anonymized: true },
      }),
    ).toBe(
      'Bảng thành viên, 2026-11-23 → 2026-11-29, track sql-30-days, đợt sql-2026, 21 dòng, ẩn danh',
    );
    expect(
      describeAudit({
        action: 'report.export',
        metadata: { ...metadata, table: 'summary', track: null, cohort: '-', anonymized: false },
      }),
    ).toBe('Bảng tổng hợp, 2026-11-23 → 2026-11-29, track tất cả, chưa gắn đợt, 21 dòng');
  });
});

describe('content report audit lines (learning-hub#121)', () => {
  it('names the action and says what changed, without the report text', () => {
    expect(actionLabel('content_report.status')).toBe('Xử lý báo lỗi nội dung');
    expect(
      describeAudit({
        action: 'content_report.status',
        metadata: { trackSlug: 'sql', from: 'open', to: 'resolved' },
      }),
    ).toBe('sql: Mới → Đã sửa');
    expect(
      describeAudit({
        action: 'content_report.issue',
        metadata: { trackSlug: 'sql', issueUrl: 'https://github.com/o/r/issues/1' },
      }),
    ).toBe('sql: https://github.com/o/r/issues/1');
  });
});

describe('track mentor audit lines (learning-hub#120)', () => {
  it('names the mentor by login and the track', () => {
    expect(actionLabel('mentor.track_assign')).toBe('Giao mentor phụ trách track');
    expect(actionLabel('mentor.track_end')).toBe('Thôi giao mentor phụ trách track');
    expect(
      describeAudit({
        action: 'mentor.track_end',
        metadata: { mentorId: 'x', mentorLogin: 'mentor1', track: 'git-basics' },
      }),
    ).toBe('@mentor1 · git-basics');
  });
});

describe('mentor path audit lines (learning-hub#143)', () => {
  it('shows a trainee assignment with its guide', () => {
    expect(
      describeAudit({
        action: 'mentor.track_assign',
        metadata: { mentorLogin: 'an', track: 'git', trainee: true, guideLogin: 'binh' },
      }),
    ).toBe('@an · git, tập sự (hướng dẫn @binh)');
    expect(actionLabel('mentor.trainee_end')).toBe('Kết thúc Mentor tập sự');
  });

  it('shows approvals and rejections with the note', () => {
    expect(
      describeAudit({
        action: 'mentor_application.approve',
        metadata: { applicantLogin: 'an', track: 'git', trainee: false, guideLogin: null },
      }),
    ).toBe('@an · git');
    expect(
      describeAudit({
        action: 'mentor_application.reject',
        metadata: { applicantLogin: 'an', track: 'git', note: 'Thử lại kỳ sau' },
      }),
    ).toBe('@an · git: Thử lại kỳ sau');
  });
});

describe('cohort audit lines (learning-hub#134)', () => {
  it('shows the track, the code, the dates and the number of milestones', () => {
    expect(actionLabel('cohort.update')).toBe('Sửa đợt học');
    expect(
      describeAudit({
        action: 'cohort.create',
        metadata: {
          trackSlug: 'git',
          code: 'jam-1',
          title: 'Study Jam',
          startsOn: '2026-12-01',
          endsOn: '2026-12-27',
          milestones: 4,
        },
      }),
    ).toBe('git · jam-1: 2026-12-01 → 2026-12-27, 4 mốc');
  });
});

describe('mentee mentor audit lines (US-11, learning-hub#120)', () => {
  it('shows the mentee, the track and the change of mentor', () => {
    expect(actionLabel('mentor.assign')).toBe('Gán mentor cho mentee');
    expect(
      describeAudit({
        action: 'mentor.assign',
        metadata: {
          menteeLogin: 'an',
          track: 'git',
          previousMentorLogin: 'old',
          mentorLogin: 'new',
        },
      }),
    ).toBe('@an · git: @old → @new');
    expect(
      describeAudit({
        action: 'mentor.unassign',
        metadata: {
          menteeLogin: 'an',
          track: 'git',
          previousMentorLogin: 'old',
          mentorLogin: null,
        },
      }),
    ).toBe('@an · git: @old → chưa có');
  });
});

describe('Q&A moderation audit lines (learning-hub#139)', () => {
  it('shows the track and what was hidden or shown again', () => {
    expect(actionLabel('qa.hide')).toBe('Ẩn bài hỏi đáp');
    expect(
      describeAudit({ action: 'qa.hide', metadata: { trackSlug: 'git', entity: 'answer' } }),
    ).toBe('git: câu trả lời');
    expect(
      describeAudit({ action: 'qa.unhide', metadata: { trackSlug: 'git', entity: 'question' } }),
    ).toBe('git: câu hỏi');
  });

  it('shows reports and how staff closed them, never the reason text', () => {
    expect(actionLabel('qa.report')).toBe('Báo cáo bài hỏi đáp');
    expect(
      describeAudit({ action: 'qa.report', metadata: { trackSlug: 'git', entity: 'answer' } }),
    ).toBe('git: câu trả lời');
    expect(
      describeAudit({
        action: 'qa.report_resolve',
        metadata: { trackSlug: 'git', entity: 'question', outcome: 'dismissed', reports: 2 },
      }),
    ).toBe('git: câu hỏi, giữ bài, đóng 2 báo cáo');
  });
});

describe('showcase audit lines (learning-hub#140)', () => {
  it('names the owner of the entry an admin took down, and the track', () => {
    expect(actionLabel('showcase.remove')).toBe('Gỡ dự án khỏi trang trưng bày');
    expect(
      describeAudit({
        action: 'showcase.remove',
        metadata: { ownerId: 'x', ownerLogin: 'alice', track: 'git-basics' },
      }),
    ).toBe('@alice · git-basics');
  });
});

describe('peer review audit lines (learning-hub#142)', () => {
  it('names the action and never shows the advice or the reason', () => {
    expect(actionLabel('peer_review.report')).toBe('Báo cáo góp ý chéo');
    expect(actionLabel('peer_review.hide')).toBe('Ẩn góp ý chéo');
    expect(actionLabel('peer_review.unhide')).toBe('Hiện lại góp ý chéo');
    expect(actionLabel('peer_review.dismiss')).toBe('Giữ góp ý chéo, đóng báo cáo');
    const ids = { submissionId: 's1', reviewerId: 'r1' };
    expect(
      describeAudit({ action: 'peer_review.report', metadata: { ...ids, withReason: true } }),
    ).toBe('Có ghi lý do');
    expect(
      describeAudit({ action: 'peer_review.report', metadata: { ...ids, withReason: false } }),
    ).toBe('Không ghi lý do');
    expect(describeAudit({ action: 'peer_review.hide', metadata: ids })).toBe('');
  });
});

describe('auditTarget (learning-hub#225)', () => {
  it('gives Vietnamese labels and distinguishes UUIDv7 rows sharing the same timestamp prefix', () => {
    const a = auditTarget({
      entityType: 'track_mentor',
      entityId: '01a22a86-0000-7000-8000-000000111111',
      metadata: {},
    });
    const b = auditTarget({
      entityType: 'track_mentor',
      entityId: '01a22a86-0000-7000-8000-000000222222',
      metadata: {},
    });
    expect(a).toEqual({ label: 'Mentor phụ trách #111111', href: '/admin/mentors' });
    expect(b).toEqual({ label: 'Mentor phụ trách #222222', href: '/admin/mentors' });
    expect(a.label).not.toBe(b.label);
  });

  it('links content reports, cohorts, weekly posts and reviews cleanly', () => {
    expect(
      auditTarget({
        entityType: 'content_report',
        entityId: '01a21307-0000-7000-8000-abcdef654321',
        metadata: { trackSlug: 'docker-basics' },
      }),
    ).toEqual({
      label: 'Báo lỗi nội dung #654321',
      href: '/admin/content-reports?track=docker-basics',
    });
    expect(
      auditTarget({
        entityType: 'cohort',
        entityId: '01a21307-0000-7000-8000-000000999999',
        metadata: { code: 'sql-2026' },
      }),
    ).toEqual({ label: 'Đợt học sql-2026', href: '/admin/cohorts' });
    expect(
      auditTarget({
        entityType: 'leaderboard_week',
        entityId: '2026-W48',
        metadata: {},
      }),
    ).toEqual({ label: 'Bảng xếp hạng tuần 48/2026', href: '/admin/leaderboard' });
    expect(
      auditTarget({
        entityType: 'review',
        entityId: '01a21307-0000-7000-8000-000000abcdef',
        metadata: { submissionId: 'sub-1' },
      }),
    ).toEqual({ label: 'Review #abcdef', href: '/reviews/sub-1' });
  });

  it('falls back to raw entityType with trailing id for unknown entities', () => {
    expect(
      auditTarget({
        entityType: 'future_entity',
        entityId: '01a22a86-0000-7000-8000-000000fedcba',
        metadata: {},
      }),
    ).toEqual({ label: 'future_entity/fedcba', raw: true });
  });
});
