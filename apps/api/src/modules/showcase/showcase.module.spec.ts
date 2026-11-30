import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { REQUIRED_ROLES } from '../../common/auth.decorators';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ENV } from '../../infrastructure/config/env';
import { ShowcaseController } from './showcase.controller';
import { ShowcaseModule } from './showcase.module';
import { ShowcaseService } from './showcase.service';

describe('ShowcaseModule', () => {
  it('resolves without a database', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), InfrastructureModule, ShowcaseModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ENV)
      .useValue({})
      .compile();

    expect(moduleRef.get(ShowcaseService)).toBeInstanceOf(ShowcaseService);
  });

  it('is open to any signed-in member; the service checks who may take an entry down', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, ShowcaseController)).toBeUndefined();
    for (const handler of ['list', 'mine', 'publish', 'remove'] as const) {
      expect(
        Reflect.getMetadata(REQUIRED_ROLES, ShowcaseController.prototype[handler]),
      ).toBeUndefined();
    }
  });
});
