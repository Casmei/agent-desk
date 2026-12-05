import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

const store = {
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
};

describe('/agents', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;

  const asLoggedInUser = (test: request.Test) =>
    test.set('cookie', session.cookie);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(async () => {
    await app.get(DatabaseClient).db.delete(agents);
  });

  afterAll(async () => {
    await app.get(DatabaseClient).db.delete(agents);
    await app.close();
  });

  it('creates, updates and lists the agent', async () => {
    const created = await asLoggedInUser(request(server).post('/agents'))
      .send(store)
      .expect(201);
    await asLoggedInUser(request(server).patch(`/agents/${created.body.id}`))
      .send({ maxInterruptions: 2 })
      .expect(200);
    const listed = await asLoggedInUser(request(server).get('/agents')).expect(
      200,
    );

    expect(listed.body).toMatchObject([
      {
        id: created.body.id,
        ...store,
        historyMessageCount: 20,
        maxIterations: 5,
        maxInterruptions: 2,
        takesNewConversations: true,
      },
    ]);
  });

  it('sets the spending limits in micro-dollars and clears one with null', async () => {
    const created = await asLoggedInUser(request(server).post('/agents'))
      .send({ ...store, spendingLimitPerConversationMicroUsd: 500_000 })
      .expect(201);

    const updated = await asLoggedInUser(
      request(server).patch(`/agents/${created.body.id}`),
    )
      .send({
        spendingLimitPerConversationMicroUsd: null,
        spendingLimitPerDayMicroUsd: 5_000_000,
      })
      .expect(200);

    expect(created.body.spendingLimitPerConversationMicroUsd).toBe(500_000);
    expect(updated.body).toMatchObject({
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });
  });

  it('rejects a spending limit that is not a positive integer', async () => {
    await asLoggedInUser(request(server).post('/agents'))
      .send({ ...store, spendingLimitPerDayMicroUsd: 0.5 })
      .expect(400);
  });

  it('answers 409 for a second agent', async () => {
    await asLoggedInUser(request(server).post('/agents'))
      .send(store)
      .expect(201);

    await asLoggedInUser(request(server).post('/agents'))
      .send(store)
      .expect(409);
  });

  it('rejects a limit that is not a positive integer', async () => {
    await asLoggedInUser(request(server).post('/agents'))
      .send({ ...store, maxIterations: 0 })
      .expect(400);
  });

  it('answers 404 when updating an unknown agent', async () => {
    await asLoggedInUser(
      request(server).patch('/agents/0197c4e0-0000-7000-8000-000000000000'),
    )
      .send({ name: 'Outro' })
      .expect(404);
  });

  it('returns agent run insights of a window', async () => {
    const response = await asLoggedInUser(
      request(server).get('/agent-runs/insights').query({
        from: '2026-11-20T03:00:00.000Z',
        to: '2026-11-21T03:00:00.000Z',
      }),
    ).expect(200);

    expect(response.body).toEqual({
      total: 0,
      completed: 0,
      discarded: 0,
      failed: 0,
      discardsByReason: [],
    });
  });

  it('rejects agent run insights when from is not before to', async () => {
    await asLoggedInUser(
      request(server).get('/agent-runs/insights').query({
        from: '2026-11-21T03:00:00.000Z',
        to: '2026-11-20T03:00:00.000Z',
      }),
    ).expect(400);
  });
});
