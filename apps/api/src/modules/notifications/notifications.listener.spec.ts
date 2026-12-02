import type { Env } from '../../infrastructure/config/env';
import type { CatalogReader } from '../catalog/catalog.reader';
import type { UsersService } from '../users/users.service';
import { NotificationsListener } from './notifications.listener';

const flush = () => new Promise((r) => setImmediate(r));

function setup(opts: { enabled?: boolean; exerciseFails?: boolean } = {}) {
  const channel = { enabled: opts.enabled ?? true, send: jest.fn(async (_c: string) => {}) };
  const catalog = {
    exercise: jest.fn(async () => {
      if (opts.exerciseFails) throw new Error('not found');
      return { title: 'Todo API', track: { title: 'Backend' } };
    }),
  } as unknown as CatalogReader;
  const users = {
    getMe: jest.fn(async () => ({ githubLogin: 'octocat', email: 'hidden@x.com' })),
  } as unknown as UsersService;
  const env = { WEB_ORIGIN: 'https://learn.example' } as Env;
  return { listener: new NotificationsListener(channel, env, catalog, users), channel, catalog };
}

const submission = { submissionId: 's-1', userId: 'u-1', exerciseId: 'e-1', status: 'x' };

describe('NotificationsListener', () => {
  it('returns before the message is sent, then sends it', async () => {
    const { listener, channel } = setup();
    expect(listener.onAwaitingReview(submission)).toBeUndefined();
    expect(channel.send).not.toHaveBeenCalled();
    await flush();
    const content = channel.send.mock.calls[0][0];
    expect(content).toContain('Todo API');
    expect(content).toContain('octocat');
    expect(content).toContain('https://learn.example/review/s-1');
    expect(content).not.toContain('hidden@x.com');
  });

  it('swallows lookup failures', async () => {
    const { listener, channel } = setup({ exerciseFails: true });
    expect(() => listener.onAwaitingReview(submission)).not.toThrow();
    await flush();
    expect(channel.send).not.toHaveBeenCalled();
  });

  it('skips the lookups when the channel is off', async () => {
    const { listener, catalog } = setup({ enabled: false });
    listener.onReviewCompleted({
      reviewId: 'r',
      submissionId: 's',
      exerciseId: 'e',
      memberId: 'm',
      reviewerId: 'v',
      outcome: 'approved',
    });
    await flush();
    expect(catalog.exercise).not.toHaveBeenCalled();
  });

  it('announces published content', async () => {
    const { listener, channel } = setup();
    listener.onContentPublished({
      actorId: null,
      versionId: 'v',
      commitSha: 'abcdef0123',
      status: 'published',
      sourceRepo: 'hcmute-dsc/learning-hub-content',
      previousCommitSha: '0123456789',
      trackSources: null,
      previousTrackSources: null,
      changes: {
        tracks: [{ slug: 'sql', title: 'SQL', isNew: false, added: [], changed: ['Ngày 1'] }],
        removed: 0,
      },
      reapplied: false,
      announce: true,
    });
    await flush();
    const msg = channel.send.mock.calls[0][0];
    expect(msg).toContain('abcdef0');
    expect(msg).toContain('• Ngày 1');
    expect(msg).toContain('/compare/0123456789...abcdef0123');
  });

  // learning-hub#300: edits alone flooded the club channel
  it('posts nothing when lessons were only edited and the admin did not ask to announce', async () => {
    const { listener, channel } = setup();
    listener.onContentPublished({
      actorId: null,
      versionId: 'v',
      commitSha: 'abcdef0123',
      status: 'published',
      sourceRepo: 'hcmute-dsc/learning-hub-content',
      previousCommitSha: '0123456789',
      trackSources: null,
      previousTrackSources: null,
      changes: {
        tracks: [{ slug: 'sql', title: 'SQL', isNew: false, added: [], changed: ['Ngày 1'] }],
        removed: 0,
      },
      reapplied: false,
      announce: false,
    });
    await flush();
    expect(channel.send).not.toHaveBeenCalled();
  });

  it('posts nothing for a publish that changed no lesson or exercise (learning-hub#25)', async () => {
    const { listener, channel } = setup();
    listener.onContentPublished({
      actorId: null,
      versionId: 'v',
      commitSha: 'abcdef0123',
      status: 'published',
      sourceRepo: 'hcmute-dsc/learning-hub-content',
      previousCommitSha: '0123456789',
      trackSources: {
        sql: { repo: 'hcmute-dsc/learning-hub-track-sql', commitSha: 'b'.repeat(40) },
      },
      previousTrackSources: null,
      changes: { tracks: [], removed: 0 },
      reapplied: false,
      announce: false,
    });
    await flush();
    expect(channel.send).not.toHaveBeenCalled();
  });

  // learning-hub#167: writing the live version again changes nothing members can read
  it('posts nothing when the live version is applied again', async () => {
    const { listener, channel } = setup();
    listener.onContentPublished({
      actorId: null,
      versionId: 'v',
      commitSha: 'abcdef0123',
      status: 'published',
      sourceRepo: 'hcmute-dsc/learning-hub-content',
      previousCommitSha: 'abcdef0123',
      trackSources: null,
      previousTrackSources: null,
      changes: {
        tracks: [{ slug: 'sql', title: 'SQL', isNew: false, added: [], changed: [] }],
        removed: 0,
      },
      reapplied: true,
      announce: false,
    });
    await flush();
    expect(channel.send).not.toHaveBeenCalled();
  });
});
