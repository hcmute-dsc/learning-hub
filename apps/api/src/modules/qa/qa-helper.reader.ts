import { Injectable } from '@nestjs/common';
import type { QaHelperStats } from '@hub/shared';
import { DomainError } from '../../common/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { isHelper } from './qa-rules';

/**
 * "Người giúp đỡ" (learning-hub#139 part 2): how many of a member's answers were marked
 * helpful. Exported for other modules (the member→mentor path, #143, reads it next).
 * Only answers members still see count: a hidden answer, or one under a hidden question,
 * does not. Staff answers count too; the label is for anyone.
 */
@Injectable()
export class QaHelperReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  helpfulAnswers(userId: string): Promise<number> {
    return this.prisma.answer.count({
      where: {
        authorId: userId,
        helpful: true,
        hidden: false,
        question: { status: { not: 'hidden' } },
      },
    });
  }

  /** For the profile /u/<login>: a count only, never the answers. 404 like the profile. */
  async statsFor(login: string): Promise<QaHelperStats> {
    const user = await this.users.findActiveByLogin(login);
    if (!user) throw DomainError.notFound('Member');
    const helpfulAnswers = await this.helpfulAnswers(user.id);
    return { helpfulAnswers, helper: isHelper(helpfulAnswers) };
  }
}
