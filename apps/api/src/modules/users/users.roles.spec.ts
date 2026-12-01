import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Clock } from '../../infrastructure/clock';
import type { Env } from '../../infrastructure/config/env';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { UserEvents } from './users.events';
import { UsersService } from './users.service';
import { ROLE_IDS } from './roles';

const ADMIN = 'admin-1';
const MEMBER = 'member-1';

function setup(roles: string[]) {
  const tx = {
    user: {
      findUnique: jest.fn().mockResolvedValue({
        id: MEMBER,
        deletedAt: null,
        roles: roles.map((code) => ({ role: { code } })),
      }),
      count: jest.fn().mockResolvedValue(2),
    },
    userRole: {
      deleteMany: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const clock: Clock = { now: () => new Date('2026-12-01T00:00:00Z') };
  const service = new UsersService(
    prisma as unknown as PrismaService,
    clock,
    events as unknown as EventEmitter2,
    {} as Env,
  );
  return { service, tx, events };
}

describe('UsersService.addRole (learning-hub#143)', () => {
  it('adds the role, keeps the others and emits role.set', async () => {
    const { service, tx, events } = setup(['member', 'content_maintainer']);
    await expect(service.addRole(ADMIN, MEMBER, 'mentor')).resolves.toBe(true);

    expect(tx.userRole.createMany).toHaveBeenCalledWith({
      data: [
        { userId: MEMBER, roleId: ROLE_IDS.member, grantedBy: ADMIN },
        { userId: MEMBER, roleId: ROLE_IDS.content_maintainer, grantedBy: ADMIN },
        { userId: MEMBER, roleId: ROLE_IDS.mentor, grantedBy: ADMIN },
      ],
    });
    expect(events.emitAsync).toHaveBeenCalledWith(UserEvents.RolesChanged, {
      actorId: ADMIN,
      userId: MEMBER,
      roles: ['member', 'content_maintainer', 'mentor'],
      previousRoles: ['member', 'content_maintainer'],
    });
  });

  it('writes nothing and emits nothing when the user already has it', async () => {
    const { service, tx, events } = setup(['member', 'mentor']);
    await expect(service.addRole(ADMIN, MEMBER, 'mentor')).resolves.toBe(false);
    expect(tx.userRole.deleteMany).not.toHaveBeenCalled();
    expect(events.emitAsync).not.toHaveBeenCalled();
  });
});
