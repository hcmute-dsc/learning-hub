import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ClubDigest, ClubDigestInput, ClubDigestStatus } from '@hub/shared';
import { DomainError } from '../../../common/errors';
import { Clock } from '../../../infrastructure/clock';
import { ENV, type Env } from '../../../infrastructure/config/env';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { ClubWeekReader } from '../../leaderboard/club-week.reader';
import { CLUB_POSTER, ClubPostGoneError, type ClubPoster } from '../ports/notification-channel';
import { previousWeek, type Week } from '../weekly-leaderboard/weekly-post';
import { ClubDigestEvents, type ClubDigestEvent } from './club-digest.events';
import { buildDigestPost, DIGEST_MAX_FINISHERS, digestFromFacts } from './club-digest';

/**
 * A row whose message id is still NULL after this long belongs to a request that died
 * while posting: the week may be posted again.
 */
const POSTING_LEASE_MS = 10 * 60_000;

/**
 * The weekly club digest (learning-hub#137). Unlike the leaderboard post there is no
 * Monday job: an admin previews last week's digest on /admin/leaderboard, may add a note
 * or leave some members out, then posts it ("Đăng bản tin") or edits it ("Cập nhật").
 *
 * The club_digest_posts row is written BEFORE Discord is called and is the lock: a
 * second click finds it and is refused. When Discord fails, the row is removed again.
 */
@Injectable()
export class ClubDigestService {
  private readonly logger = new Logger(ClubDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly reader: ClubWeekReader,
    @Inject(CLUB_POSTER) private readonly poster: ClubPoster,
    @Inject(ENV) private readonly env: Env,
    private readonly events: EventEmitter2,
  ) {}

  async status(): Promise<ClubDigestStatus> {
    const now = this.clock.now();
    const week = previousWeek(now);
    const [record, preview] = await Promise.all([
      this.prisma.clubDigestPost.findUnique({ where: { weekId: week.id } }),
      this.digestOf(week),
    ]);
    let state: ClubDigestStatus['state'] = 'not_posted';
    if (record?.discordMessageId) state = 'posted';
    else if (record && now.getTime() - record.postedAt.getTime() < POSTING_LEASE_MS) {
      state = 'posting';
    }
    return {
      weekId: week.id,
      startsAt: week.startsAt.toISOString(),
      endsAt: week.endsAt.toISOString(),
      enabled: this.poster.enabled,
      state,
      postedAt: state === 'posted' && record ? record.postedAt.toISOString() : null,
      updatedAt:
        state === 'posted' && record && record.updatedAt > record.postedAt
          ? record.updatedAt.toISOString()
          : null,
      note: record?.note ?? '',
      hiddenUserIds: record?.hiddenUserIds ?? [],
      preview,
    };
  }

  /** "Đăng bản tin": post last week's digest once. */
  async postNow(actorId: string, input: ClubDigestInput): Promise<ClubDigestStatus> {
    this.assertEnabled();
    const now = this.clock.now();
    const week = previousWeek(now);
    const digest = await this.digestOf(week);
    const post = buildDigestPost({
      weekId: week.id,
      digest,
      ...input,
      hubUrl: this.env.WEB_ORIGIN,
    });
    if (!post) throw DomainError.conflict('Tuần trước chưa có gì để đưa vào bản tin.');

    // A request that died mid-post must not block the week forever.
    await this.prisma.clubDigestPost.deleteMany({
      where: {
        weekId: week.id,
        discordMessageId: null,
        postedAt: { lt: new Date(now.getTime() - POSTING_LEASE_MS) },
      },
    });
    const { count } = await this.prisma.clubDigestPost.createMany({
      data: [
        {
          weekId: week.id,
          note: input.note,
          hiddenUserIds: input.hiddenUserIds,
          postedAt: now,
          updatedAt: now,
        },
      ],
      skipDuplicates: true,
    });
    if (count !== 1) {
      throw DomainError.conflict(
        'Bản tin tuần này đã đăng hoặc đang đăng. Dùng "Cập nhật" để sửa bài.',
      );
    }

    let messageId: string | null;
    try {
      ({ messageId } = await this.poster.post(post));
    } catch (err) {
      await this.prisma.clubDigestPost.delete({ where: { weekId: week.id } });
      this.logger.warn({ err, week: week.id }, 'Club digest not accepted by Discord');
      throw new DomainError(
        'UPSTREAM_ERROR',
        502,
        'Discord chưa nhận bản tin. Thử lại sau ít phút.',
      );
    }
    // The digest is on Discord now: a bookkeeping failure must not turn that into an
    // error (the admin would see "failed" and the audit row would be lost). It only
    // loses the "Cập nhật" link, like the leaderboard post.
    if (messageId) {
      try {
        // updatedAt = postedAt: setting the message id is not an edit.
        await this.prisma.clubDigestPost.update({
          where: { weekId: week.id },
          data: { discordMessageId: messageId, updatedAt: now },
        });
      } catch (err) {
        this.logger.error({ err, week: week.id }, 'Club digest posted, message id not saved');
      }
    } else {
      this.logger.warn({ week: week.id }, 'Club digest posted without a message id');
    }
    await this.emit(ClubDigestEvents.Posted, actorId, week, digest, input.hiddenUserIds);
    return this.status();
  }

  /** "Cập nhật": recompute last week and edit the message on Discord (pings nobody). */
  async update(actorId: string, input: ClubDigestInput): Promise<ClubDigestStatus> {
    this.assertEnabled();
    const week = previousWeek(this.clock.now());
    const record = await this.prisma.clubDigestPost.findUnique({ where: { weekId: week.id } });
    if (!record?.discordMessageId) {
      throw DomainError.conflict('Tuần này chưa có bản tin trên Discord để cập nhật.');
    }
    const digest = await this.digestOf(week);
    const post = buildDigestPost({
      weekId: week.id,
      digest,
      ...input,
      hubUrl: this.env.WEB_ORIGIN,
    });
    if (!post) throw DomainError.conflict('Bản tin giờ không còn gì để đăng, nên không sửa bài.');
    try {
      await this.poster.edit(record.discordMessageId, post);
    } catch (err) {
      if (!(err instanceof ClubPostGoneError)) throw err;
      // Deleted on Discord: forget it, so the week can be posted again.
      await this.prisma.clubDigestPost.delete({ where: { weekId: week.id } });
      throw new DomainError(
        'NOT_FOUND',
        404,
        'Bản tin trên Discord đã bị xoá. Bấm "Đăng bản tin" để đăng lại.',
      );
    }
    await this.prisma.clubDigestPost.update({
      where: { weekId: week.id },
      data: { note: input.note, hiddenUserIds: input.hiddenUserIds, updatedAt: this.clock.now() },
    });
    await this.emit(ClubDigestEvents.Updated, actorId, week, digest, input.hiddenUserIds);
    return this.status();
  }

  private assertEnabled(): void {
    if (!this.poster.enabled) {
      throw DomainError.conflict('Chưa cấu hình webhook kênh CLB (DISCORD_WEBHOOK_URL).');
    }
  }

  private async digestOf(week: Week): Promise<ClubDigest> {
    return digestFromFacts(await this.reader.factsBetween(week.startsAt, week.endsAt));
  }

  private async emit(
    type: string,
    actorId: string,
    week: Week,
    digest: ClubDigest,
    hiddenUserIds: string[],
  ): Promise<void> {
    const hidden = new Set(hiddenUserIds);
    const named = digest.finishers.filter((f) => !hidden.has(f.user.id)).length;
    const event: ClubDigestEvent = {
      actorId,
      weekId: week.id,
      members: Math.min(named, DIGEST_MAX_FINISHERS),
      hidden: digest.finishers.length - named,
    };
    await this.events.emitAsync(type, event);
  }
}
