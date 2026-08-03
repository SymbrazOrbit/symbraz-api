import { Test, TestingModule } from '@nestjs/testing';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Throttle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Server } from 'node:http';
import request from 'supertest';

@Controller('throttle-test')
class ThrottleTestController {
  @Get('default')
  default() {
    return { ok: true };
  }

  @Throttle({ default: { ttl: 60_000, limit: 1 } })
  @Get('strict')
  strict() {
    return { ok: true };
  }
}

describe('ThrottlerGuard', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 2 }])],
      controllers: [ThrottleTestController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 429 after the global threshold is exceeded', async () => {
    const server = app.getHttpServer() as Server;

    await request(server).get('/throttle-test/default').expect(200);
    await request(server).get('/throttle-test/default').expect(200);
    await request(server).get('/throttle-test/default').expect(429);
  });

  it('applies the stricter @Throttle override', async () => {
    const server = app.getHttpServer() as Server;

    await request(server).get('/throttle-test/strict').expect(200);
    await request(server).get('/throttle-test/strict').expect(429);
  });
});
