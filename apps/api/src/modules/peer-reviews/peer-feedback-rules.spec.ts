import type { Role } from '@hub/shared';
import { DomainError } from '../../common/errors';
import {
  assertAuthor,
  assertCanModerate,
  helpfulChange,
  moderationChange,
  reportChange,
} from './peer-feedback-rules';

const viewer = (id: string, ...roles: Role[]) => ({ id, roles: ['member', ...roles] as Role[] });
const AN = viewer('an');
const BINH = viewer('binh');
const MENTOR = viewer('chau', 'mentor');
const ADMIN = viewer('dung', 'admin');

const NOW = new Date('2026-12-02T03:00:00Z'); // 10:00 Vietnam time
const EARLIER_TODAY = new Date('2026-12-01T17:30:00Z'); // 00:30 Vietnam time, 2/12
const YESTERDAY = new Date('2026-12-01T16:30:00Z'); // 23:30 Vietnam time, 1/12

const fresh = {
  helpfulAt: null as Date | null,
  reportedAt: null as Date | null,
  reportClosedAt: null as Date | null,
  hiddenAt: null as Date | null,
};

function statusOf(fn: () => unknown): number | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof DomainError ? e.status : -1;
  }
}

describe('assertAuthor', () => {
  it('lets only the submission’s author react, and hides hidden advice from them', () => {
    expect(statusOf(() => assertAuthor(BINH, 'binh', fresh))).toBeNull();
    expect(statusOf(() => assertAuthor(AN, 'binh', fresh))).toBe(403);
    expect(statusOf(() => assertAuthor(MENTOR, 'binh', fresh))).toBe(403);
    expect(statusOf(() => assertAuthor(BINH, 'binh', { ...fresh, hiddenAt: NOW }))).toBe(404);
  });
});

describe('helpfulChange', () => {
  it('marks and unmarks, and sending the same value twice changes nothing', () => {
    expect(helpfulChange(fresh, true, NOW)).toEqual({ helpfulAt: NOW });
    expect(helpfulChange(fresh, false, NOW)).toBeUndefined();
    const marked = { ...fresh, helpfulAt: EARLIER_TODAY };
    expect(helpfulChange(marked, true, NOW)).toBeUndefined();
    expect(helpfulChange(marked, false, NOW)).toEqual({ helpfulAt: null });
  });

  it('keeps a mark from an earlier day: it is already counted on a profile', () => {
    const counted = { ...fresh, helpfulAt: YESTERDAY };
    expect(statusOf(() => helpfulChange(counted, false, NOW))).toBe(409);
  });

  it('does not mark reported advice as helpful', () => {
    expect(statusOf(() => helpfulChange({ ...fresh, reportedAt: NOW }, true, NOW))).toBe(409);
  });
});

describe('reportChange', () => {
  it('reports once, with a trimmed reason or none', () => {
    expect(reportChange(fresh, '  Lời lẽ khó nghe ', NOW)).toEqual({
      reportedAt: NOW,
      reportReason: 'Lời lẽ khó nghe',
    });
    expect(reportChange(fresh, '   ', NOW).reportReason).toBeNull();
    expect(reportChange(fresh, undefined, NOW).reportReason).toBeNull();
    expect(statusOf(() => reportChange({ ...fresh, reportedAt: NOW }, undefined, NOW))).toBe(409);
  });

  it('does not report advice the author marked helpful', () => {
    expect(statusOf(() => reportChange({ ...fresh, helpfulAt: NOW }, undefined, NOW))).toBe(409);
  });
});

describe('assertCanModerate', () => {
  it('is for mentors and admins, but not on their own submission', () => {
    expect(statusOf(() => assertCanModerate(MENTOR, 'binh'))).toBeNull();
    expect(statusOf(() => assertCanModerate(ADMIN, 'binh'))).toBeNull();
    expect(statusOf(() => assertCanModerate(MENTOR, 'chau'))).toBe(403);
    expect(statusOf(() => assertCanModerate(AN, 'binh'))).toBe(403);
  });
});

describe('moderationChange', () => {
  const reported = { ...fresh, reportedAt: YESTERDAY };

  it('hides, closing an open report, and shows it again', () => {
    expect(moderationChange(reported, 'hide', NOW)).toEqual({ hiddenAt: NOW, reportClosedAt: NOW });
    expect(moderationChange(fresh, 'hide', NOW)).toEqual({ hiddenAt: NOW });
    const hidden = { ...reported, hiddenAt: NOW, reportClosedAt: NOW };
    expect(moderationChange(hidden, 'unhide', NOW)).toEqual({ hiddenAt: null });
  });

  it('keeps reported advice and closes the report', () => {
    expect(moderationChange(reported, 'dismiss', NOW)).toEqual({ reportClosedAt: NOW });
  });

  it('answers 409 when the action no longer fits (someone else just did it)', () => {
    expect(statusOf(() => moderationChange({ ...fresh, hiddenAt: NOW }, 'hide', NOW))).toBe(409);
    expect(statusOf(() => moderationChange(fresh, 'unhide', NOW))).toBe(409);
    expect(statusOf(() => moderationChange(fresh, 'dismiss', NOW))).toBe(409);
    const kept = { ...reported, reportClosedAt: NOW };
    expect(statusOf(() => moderationChange(kept, 'dismiss', NOW))).toBe(409);
  });
});
