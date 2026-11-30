import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { contactText } from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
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

describe('POST /conversations/:conversationId/messages', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let queue: Queue;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(channelConnections);
    await db.delete(credentials);
  }

  async function aConversationId(): Promise<string> {
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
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
    return conversation?.id ?? '';
  }

  beforeAll(async () => {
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
    await clearTables();
    await queue.obliterate({ force: true });
  });

  afterAll(async () => {
    await clearTables();
    await queue.obliterate({ force: true });
    await app.close();
  });

  it('records a pending message and schedules its delivery', async () => {
    const conversationId = await aConversationId();

    const response = await request(server)
      .post(`/conversations/${conversationId}/messages`)
      .set('cookie', session.cookie)
      .send({ text: 'Temos sim!' })
      .expect(202);

    expect(response.body).toMatchObject({
      conversationId,
      direction: 'outbound',
      author: 'human',
      status: 'pending',
      content: 'Temos sim!',
    });
    // The consumer may already be working on the job, so look at every state.
    const jobs = await queue.getJobs([
      'waiting',
      'active',
      'delayed',
      'failed',
      'completed',
    ]);
    expect(jobs.map((job) => job.data)).toContainEqual({
      businessId: session.businessId,
      messageId: response.body.id,
    });
  });

  it('answers 404 for an unknown conversation', async () => {
    await request(server)
      .post('/conversations/0197c4e0-0000-7000-8000-000000000000/messages')
      .set('cookie', session.cookie)
      .send({ text: 'Oi' })
      .expect(404);
  });

  it('rejects an empty text', async () => {
    const conversationId = await aConversationId();

    await request(server)
      .post(`/conversations/${conversationId}/messages`)
      .set('cookie', session.cookie)
      .send({ text: '' })
      .expect(400);
  });
});
