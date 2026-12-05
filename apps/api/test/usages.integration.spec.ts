import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/usages/insights', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns usage insights', async () => {
    const response = await request(server)
      .get('/usages/insights')
      .query({
        from: '2026-11-20T03:00:00.000Z',
        to: '2026-11-21T03:00:00.000Z',
      })
      .set('cookie', session.cookie)
      .expect(200);

    expect(response.body).toEqual({
      costMicroUsd: 0,
      promptTokens: 0,
      completionTokens: 0,
      conversationsWithUsage: 0,
      recordedSince: null,
    });
  });

  it('rejects a window that is not a date', async () => {
    await request(server)
      .get('/usages/insights')
      .query({ from: 'ontem', to: '2026-11-21T03:00:00.000Z' })
      .set('cookie', session.cookie)
      .expect(400);
  });

  it('rejects a window longer than the 30-day period', async () => {
    await request(server)
      .get('/usages/insights')
      .query({
        from: '2000-01-01T00:00:00.000Z',
        to: '2030-01-01T00:00:00.000Z',
      })
      .set('cookie', session.cookie)
      .expect(400);
  });
});
