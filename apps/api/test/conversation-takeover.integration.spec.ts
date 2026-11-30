import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../src/modules/agent/application/debounce-window.port.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { contactText } from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import {
  contacts,
  conversationOwners,
  conversations,
  messages,
} from '../src/modules/conversations/infrastructure/conversations.schema.js';
import { eventSubscriptions } from '../src/modules/events/infrastructure/event-subscriptions.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';
import {
  startWebhookReceiver,
  type WebhookReceiver,
} from './webhook-receiver.js';

describe('POST /conversations/:conversationId/takeover', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let debounceQueue: Queue;
  let webhookUrl: string;
  let webhookToken: string;
  let receiver: WebhookReceiver;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(eventSubscriptions);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(channelConnections);
    await db.delete(credentials);
    await db.delete(agents);
  }

  function sendWebhook(payload: object) {
    return request(server)
      .post(webhookUrl)
      .set('x-webhook-token', webhookToken)
      .send(payload)
      .expect(200);
  }

  function takeOver(conversationId: string) {
    return request(server)
      .post(`/conversations/${conversationId}/takeover`)
      .set('cookie', session.cookie);
  }

  async function anAgentId(): Promise<string> {
    const agent = await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
    return agent.body.id;
  }

  async function theConversationId(): Promise<string> {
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
    debounceQueue = app.get(getQueueToken(DEBOUNCE_WINDOW_QUEUE));
    receiver = await startWebhookReceiver();
  });

  beforeEach(async () => {
    await clearTables();
    await debounceQueue.obliterate({ force: true });
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const connection = await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    webhookUrl = `/webhooks/evolution/${connection.body.id}`;
    webhookToken = connection.body.webhookToken;
  });

  afterAll(async () => {
    await clearTables();
    await debounceQueue.obliterate({ force: true });
    await receiver.close();
    await app.close();
  });

  it('hands the conversation over to the human, and the agent stays silent on the next contact message', async () => {
    await anAgentId();
    await sendWebhook(contactText);
    await debounceQueue.obliterate({ force: true });
    const conversationId = await theConversationId();

    const response = await takeOver(conversationId).expect(200);

    expect(response.body).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: true,
    });
    const next = structuredClone(contactText) as typeof contactText;
    next.data.key.id = 'TESTMSG00000099';
    await sendWebhook(next);
    expect(await debounceQueue.getJobs(['delayed'])).toEqual([]);
  });

  it('publishes ConversationHandedOff when the human takes over from the panel', async () => {
    await request(server)
      .post('/event-subscriptions')
      .set('cookie', session.cookie)
      .send({
        eventType: 'ConversationHandedOff',
        action: 'webhook',
        url: receiver.url('/handoff'),
      })
      .expect(201);
    await anAgentId();
    await sendWebhook(contactText);
    const conversationId = await theConversationId();

    await takeOver(conversationId).expect(200);

    await vi.waitFor(() => expect(receiver.requests).toHaveLength(1), {
      timeout: 3000,
    });
    expect(receiver.requests[0]?.body).toMatchObject({
      type: 'ConversationHandedOff',
      data: { conversationId, reason: 'human_takeover', summary: null },
    });
  });

  it('changes nothing and says so when the human already owns the conversation', async () => {
    await sendWebhook(contactText);
    const conversationId = await theConversationId();

    const response = await takeOver(conversationId).expect(200);

    expect(response.body).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: false,
    });
    expect(
      await app.get(DatabaseClient).db.select().from(conversationOwners),
    ).toHaveLength(1);
  });

  it('answers 404 for an unknown conversation', async () => {
    await takeOver('0197c4e0-0000-7000-8000-000000000000').expect(404);
  });
});
