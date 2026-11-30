import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import { eventSubscriptions } from '../src/modules/events/infrastructure/event-subscriptions.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/event-subscriptions', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(eventSubscriptions);
    await db.delete(credentials);
  }

  async function aHeaderCredentialId(cookie = session.cookie): Promise<string> {
    const credential = await request(server)
      .post('/credentials/http-header')
      .set('cookie', cookie)
      .send({
        name: 'Chave do n8n',
        headerName: 'x-n8n-key',
        headerValue: 'n8n-secret',
      })
      .expect(201);
    return credential.body.id;
  }

  function create(body: object, cookie = session.cookie) {
    return request(server)
      .post('/event-subscriptions')
      .set('cookie', cookie)
      .send(body);
  }

  const handoffWebhook = {
    eventType: 'ConversationHandedOff',
    action: 'webhook',
    url: 'https://n8n.loja.com/webhook/handoff',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('creates a webhook subscription', async () => {
    const credentialId = await aHeaderCredentialId();

    const created = await create({ ...handoffWebhook, credentialId }).expect(
      201,
    );

    expect(created.body).toEqual({
      id: expect.any(String),
      eventType: 'ConversationHandedOff',
      action: 'webhook',
      url: 'https://n8n.loja.com/webhook/handoff',
      credentialId,
      enabled: true,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const listed = await request(server)
      .get('/event-subscriptions')
      .set('cookie', session.cookie)
      .expect(200);
    expect(listed.body).toEqual([created.body]);
  });

  it('turns a subscription off and on', async () => {
    const created = await create(handoffWebhook).expect(201);
    const patch = (enabled: boolean) =>
      request(server)
        .patch(`/event-subscriptions/${created.body.id}`)
        .set('cookie', session.cookie)
        .send({ enabled })
        .expect(200);

    expect((await patch(false)).body.enabled).toBe(false);
    expect((await patch(true)).body.enabled).toBe(true);
  });

  it('deletes a subscription', async () => {
    const created = await create(handoffWebhook).expect(201);

    await request(server)
      .delete(`/event-subscriptions/${created.body.id}`)
      .set('cookie', session.cookie)
      .expect(204);

    const listed = await request(server)
      .get('/event-subscriptions')
      .set('cookie', session.cookie)
      .expect(200);
    expect(listed.body).toEqual([]);
  });

  it('answers 404 for a subscription of another business', async () => {
    const other = await createBusinessSession(server);
    const created = await create(handoffWebhook, other.cookie).expect(201);

    await request(server)
      .patch(`/event-subscriptions/${created.body.id}`)
      .set('cookie', session.cookie)
      .send({ enabled: false })
      .expect(404);
  });
});
