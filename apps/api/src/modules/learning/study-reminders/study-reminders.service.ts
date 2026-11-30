import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainError } from '../../../common/errors';
import { Clock } from '../../../infrastructure/clock';
import { CatalogReader } from '../../catalog/catalog.reader';
import { LearningEvents, type StudyReminderDueEvent } from '../learning.events';
import { summarize } from '../progress';
import { ProgressService } from '../progress.service';
import { leftInChapter, pickReminderTrack } from './reminder-rules';
import { StudyReminderRepository } from './study-reminder.repository';

/**
 * Study reminders (learning-hub#136): once a day, a member who learned nothing for 5 days
 * gets one bell about the track they were on, linking to the next item. The bell goes
 * through StudyReminderDue → InboxListener → outbox (like #131), so it also reaches the
 * email digest of members who turned it on.
 */
@Injectable()
export class StudyRemindersService {
  private readonly logger = new Logger(StudyRemindersService.name);

  constructor(
    private readonly repo: StudyReminderRepository,
    private readonly catalog: CatalogReader,
    private readonly progress: ProgressService,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  /** One run for the Vietnam day `day`. Returns how many reminders were sent. */
  async run(day: string): Promise<number> {
    const now = this.clock.now();
    let sent = 0;
    for (const member of await this.repo.candidates()) {
      const trackId = pickReminderTrack(now, member.lastLearnedAt, member.enrollments);
      if (!trackId) continue;
      try {
        if (await this.remind(member.userId, trackId, day)) sent++;
      } catch (err) {
        // One member's archived track or bad data must not stop everyone else's reminder.
        if (!(err instanceof DomainError)) throw err;
        this.logger.warn({ err, userId: member.userId, trackId }, 'Study reminder skipped');
      }
    }
    this.logger.log({ day, sent }, 'Study reminders sent');
    return sent;
  }

  private async remind(userId: string, trackId: string, day: string): Promise<boolean> {
    const outline = await this.catalog.trackOutline({ id: trackId });
    const statuses = await this.progress.statusesFor(userId, outline);
    // Every item done but not stored as completed yet: nothing to remind about.
    const next = summarize(outline.items, statuses).next;
    if (!next) return false;
    // The row is the claim: whoever writes it first sends the bell, nobody else does.
    if (!(await this.repo.claim(userId, trackId, day, this.clock.now()))) return false;

    const event: StudyReminderDueEvent = {
      userId,
      trackSlug: outline.slug,
      trackTitle: outline.title,
      next,
      leftInChapter: leftInChapter(outline.items, statuses, next),
      mentor: await this.repo.activeMentor(userId, trackId),
    };
    await this.events.emitAsync(LearningEvents.StudyReminderDue, event);
    return true;
  }
}
