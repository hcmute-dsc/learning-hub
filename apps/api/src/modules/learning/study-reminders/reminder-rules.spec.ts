import type { OutlineItem } from '../../catalog/catalog.reader';
import type { ItemStatuses } from '../progress';
import { leftInChapter, pickReminderTrack, runDay, type EnrollmentFacts } from './reminder-rules';

const now = new Date('2026-12-10T12:00:00Z'); // 19:00 in Vietnam
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

function enrollment(over: Partial<EnrollmentFacts> = {}): EnrollmentFacts {
  return {
    trackId: 'git',
    enrolledAt: daysAgo(30),
    lastActivityAt: daysAgo(6),
    remindersSentAt: [],
    ...over,
  };
}

describe('runDay', () => {
  it('runs from 19:00 Vietnam time, once per Vietnam day', () => {
    expect(runDay(new Date('2026-12-10T11:59:00Z'), null)).toBeNull(); // 18:59
    expect(runDay(new Date('2026-12-10T12:00:00Z'), null)).toBe('2026-12-10');
    expect(runDay(new Date('2026-12-10T12:00:00Z'), '2026-12-10')).toBeNull();
    // 01:00 on 11/12 in Vietnam is before 19:00 of that day
    expect(runDay(new Date('2026-12-10T18:00:00Z'), '2026-12-10')).toBeNull();
    expect(runDay(new Date('2026-12-11T12:30:00Z'), '2026-12-10')).toBe('2026-12-11');
  });
});

describe('pickReminderTrack', () => {
  it('reminds a member who learned nothing for 5 days', () => {
    expect(pickReminderTrack(now, daysAgo(5), [enrollment()])).toBe('git');
  });

  it('does not remind a member who learned in the last 5 days, in any track', () => {
    expect(pickReminderTrack(now, daysAgo(4), [enrollment()])).toBeNull();
  });

  it('counts a new enrollment as activity', () => {
    expect(pickReminderTrack(now, null, [enrollment({ enrolledAt: daysAgo(2) })])).toBeNull();
    expect(pickReminderTrack(now, null, [enrollment({ enrolledAt: daysAgo(6) })])).toBe('git');
  });

  it('sends at most one reminder per track in 7 days', () => {
    const e = enrollment({ remindersSentAt: [daysAgo(6)] });
    expect(pickReminderTrack(now, daysAgo(20), [e])).toBeNull();
    const later = enrollment({ remindersSentAt: [daysAgo(7)] });
    expect(pickReminderTrack(now, daysAgo(20), [later])).toBe('git');
  });

  it('stops after 3 reminders in a row without the member coming back', () => {
    const three = [daysAgo(8), daysAgo(15), daysAgo(22)];
    expect(pickReminderTrack(now, daysAgo(30), [enrollment({ remindersSentAt: three })])).toBe(
      null,
    );
    // learned after the second one: only one reminder since then
    expect(pickReminderTrack(now, daysAgo(12), [enrollment({ remindersSentAt: three })])).toBe(
      'git',
    );
  });

  it('picks the track the member worked on last and skips blocked ones', () => {
    const sql = enrollment({ trackId: 'sql', lastActivityAt: daysAgo(10) });
    const git = enrollment({ trackId: 'git', lastActivityAt: daysAgo(6) });
    expect(pickReminderTrack(now, daysAgo(6), [sql, git])).toBe('git');
    const gitReminded = { ...git, remindersSentAt: [daysAgo(1)] };
    expect(pickReminderTrack(now, daysAgo(6), [sql, gitReminded])).toBe('sql');
  });

  it('returns null with no active enrollment', () => {
    expect(pickReminderTrack(now, daysAgo(10), [])).toBeNull();
  });
});

describe('leftInChapter', () => {
  const items: OutlineItem[] = [
    { kind: 'lesson', id: 'l1', title: 'L1', moduleSlug: 'm1' },
    { kind: 'lesson', id: 'l2', title: 'L2', moduleSlug: 'm1' },
    { kind: 'exercise', id: 'e1', title: 'E1', moduleSlug: 'm1' },
    { kind: 'lesson', id: 'l3', title: 'L3', moduleSlug: 'm2' },
  ];
  const statuses: ItemStatuses = {
    lessons: new Map([['l1', 'completed' as const]]),
    exercises: new Map(),
  };

  it('counts the items not done in the chapter of the next item, the next one included', () => {
    expect(leftInChapter(items, statuses, { kind: 'lesson', id: 'l2', title: 'L2' })).toBe(2);
  });

  it('is 0 when the item is not in the outline', () => {
    expect(leftInChapter(items, statuses, { kind: 'lesson', id: 'x', title: 'X' })).toBe(0);
  });
});
