import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { Clock } from '../../../infrastructure/clock';
import { runDay } from './reminder-rules';
import { StudyRemindersService } from './study-reminders.service';

/** Checking every 10 minutes is enough for "once a day from 19:00". */
const CHECK_MS = 10 * 60_000;

/**
 * Timer for the daily study reminders (learning-hub#136), in the style of OutboxWorker:
 * started from main.ts only, so the content:sync CLI and the tests never run it.
 * `lastRunDay` only saves work: after a restart the day runs again, and the
 * (user, day) claim in study_reminders keeps it from reminding anyone twice. The same
 * claim keeps it safe with several API processes.
 */
@Injectable()
export class StudyReminderJob implements OnApplicationShutdown {
  private readonly logger = new Logger(StudyReminderJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private lastRunDay: string | null = null;

  constructor(
    private readonly clock: Clock,
    private readonly reminders: StudyRemindersService,
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), CHECK_MS);
    this.timer.unref();
    void this.tick();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Never throws. A failed run is tried again at the next check. */
  async tick(): Promise<void> {
    if (this.running) return;
    const day = runDay(this.clock.now(), this.lastRunDay);
    if (!day) return;
    this.running = true;
    try {
      await this.reminders.run(day);
      this.lastRunDay = day;
    } catch (err) {
      this.logger.error({ err, day }, 'Study reminder run failed');
    } finally {
      this.running = false;
    }
  }
}
