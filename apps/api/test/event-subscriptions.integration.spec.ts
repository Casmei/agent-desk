import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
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

  // Credentials stay: other test files leave channel connections that point to theirs.
  // The handoff notice of the business stays too: it comes with the business.
  async function clearTables() {
    await app
      .get(DatabaseClient)
      .db.delete(eventSubscriptions)
      .where(eq(eventSubscriptions.system, false));
  }

  function list(cookie = session.cookie) {
    return request(server)
      .get('/event-subscriptions')
      .set('cookie', cookie)
      .expect(200);
  }

  async function theHandoffNotice() {
    const listed = await list();
    return listed.body.find(
      (subscription: { system: boolean }) => subscription.system,
    );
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
      address: null,
      textTemplate: null,
      system: false,
      enabled: true,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect((await list()).body).toContainEqual(created.body);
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

    expect(
      (await list()).body.map(({ id }: { id: string }) => id),
    ).not.toContain(created.body.id);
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

  it('creates a send_channel_message subscription with a text template', async () => {
    const created = await create({
      eventType: 'AgentRunFailed',
      action: 'send_channel_message',
      address: '5521977776666',
      textTemplate: 'A Duda falhou: {{data.reason}}',
    }).expect(201);

    expect(created.body).toMatchObject({
      action: 'send_channel_message',
      address: '5521977776666',
      textTemplate: 'A Duda falhou: {{data.reason}}',
      url: null,
      credentialId: null,
      system: false,
    });
  });

  it('comes with the handoff notice of the business, on and without an address', async () => {
    expect(await theHandoffNotice()).toMatchObject({
      eventType: 'ConversationHandedOff',
      action: 'send_channel_message',
      address: null,
      textTemplate: expect.stringContaining('{{data.summary}}'),
      system: true,
      enabled: true,
    });
  });

  it('edits the address and the text of the handoff notice', async () => {
    const notice = await theHandoffNotice();

    const edited = await request(server)
      .patch(`/event-subscriptions/${notice.id}`)
      .set('cookie', session.cookie)
      .send({
        address: '5521977776666',
        textTemplate: 'Corre: {{data.summary}}',
      })
      .expect(200);

    expect(edited.body).toMatchObject({
      address: '5521977776666',
      textTemplate: 'Corre: {{data.summary}}',
    });
  });

  it('refuses to delete the handoff notice', async () => {
    const notice = await theHandoffNotice();

    await request(server)
      .delete(`/event-subscriptions/${notice.id}`)
      .set('cookie', session.cookie)
      .expect(409);
  });

  it('refuses a setting of another action', async () => {
    const notice = await theHandoffNotice();

    await request(server)
      .patch(`/event-subscriptions/${notice.id}`)
      .set('cookie', session.cookie)
      .send({ url: 'https://n8n.loja.com/webhook/handoff' })
      .expect(400);
  });
});
