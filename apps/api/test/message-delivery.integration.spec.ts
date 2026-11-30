import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { contactText } from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import {
  type FakeEvolutionServer,
  startFakeEvolution,
} from '../src/modules/channels/infrastructure/evolution/fake-evolution-server.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import { MESSAGE_DELIVERY_QUEUE } from '../src/modules/conversations/application/message-delivery.port.js';
import {
  contacts,
  conversationOwners,
  conversations,
  messages,
} from '../src/modules/conversations/infrastructure/conversations.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('message delivery', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let queue: Queue;
  let evolution: FakeEvolutionServer;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(channelConnections);
    await db.delete(credentials);
  }

  async function sendMessage(): Promise<string> {
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: evolution.baseUrl,
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const created = await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    await request(server)
      .post(`/webhooks/evolution/${created.body.id}`)
      .set('x-webhook-token', created.body.webhookToken)
      .send(contactText)
      .expect(200);
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    const sent = await request(server)
      .post(`/conversations/${conversation?.id}/messages`)
      .set('cookie', session.cookie)
      .send({ text: 'Temos sim!' })
      .expect(202);
    return sent.body.id;
  }

  async function settledMessage(id: string) {
    const { db } = app.get(DatabaseClient);
    for (let attempt = 0; attempt < 100; attempt++) {
      const [message] = await db
        .select()
        .from(messages)
        .where(eq(messages.id, id));
      if (message && message.status !== 'pending') return message;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('message still pending');
  }

  beforeAll(async () => {
    evolution = await startFakeEvolution();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
    queue = app.get(getQueueToken(MESSAGE_DELIVERY_QUEUE));
  });

  beforeEach(async () => {
    await queue.obliterate({ force: true });
    await clearTables();
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await clearTables();
    await app.close();
    await evolution.close();
  });

  it('delivers the message through the provider and records it as sent', async () => {
    evolution.respond('/message/sendText/store', 201, {
      key: { remoteJid: '100000000000001@lid', fromMe: true, id: '3EB0ABC' },
    });

    const message = await settledMessage(await sendMessage());

    expect(message).toMatchObject({ status: 'sent', externalId: '3EB0ABC' });
    expect(evolution.requests.at(-1)?.body).toEqual({
      number: '100000000000001@lid',
      text: 'Temos sim!',
    });
  });

  it('records the message as failed after the last attempt', async () => {
    evolution.respond('/message/sendText/store', 500, { error: 'boom' });

    const message = await settledMessage(await sendMessage());

    expect(message).toMatchObject({ status: 'failed', externalId: null });
  }, 15_000);
});
