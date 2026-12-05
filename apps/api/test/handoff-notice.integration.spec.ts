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
import {
  type FakeEvolutionServer,
  startFakeEvolution,
} from '../src/modules/channels/infrastructure/evolution/fake-evolution-server.js';
import { HandOffConversation } from '../src/modules/conversations/application/hand-off-conversation.use-case.js';
import { MESSAGE_DELIVERY_QUEUE } from '../src/modules/conversations/application/message-delivery.port.js';
import {
  contacts,
  conversationOwners,
  conversations,
  messages,
} from '../src/modules/conversations/infrastructure/conversations.schema.js';
import { EVENT_DELIVERIES_QUEUE } from '../src/modules/events/application/event-delivery.port.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import { DOMAIN_EVENTS_QUEUE } from '../src/shared/events/event-publisher.port.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('handoff notice', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let evolution: FakeEvolutionServer;
  let queues: Queue[];
  let webhookUrl: string;
  let webhookToken: string;

  async function clear() {
    const { db } = app.get(DatabaseClient);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(channelConnections);
    await db.delete(agents);
    for (const queue of queues) await queue.obliterate({ force: true });
  }

  async function theHandoffNoticeId(): Promise<string> {
    const listed = await request(server)
      .get('/event-subscriptions')
      .set('cookie', session.cookie)
      .expect(200);
    return listed.body.find((s: { system: boolean }) => s.system).id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
    evolution = await startFakeEvolution();
    queues = [
      DOMAIN_EVENTS_QUEUE,
      EVENT_DELIVERIES_QUEUE,
      MESSAGE_DELIVERY_QUEUE,
      DEBOUNCE_WINDOW_QUEUE,
    ].map((name) => app.get(getQueueToken(name)));
  });

  beforeEach(async () => {
    await clear();
    evolution.requests.length = 0;
    evolution.respond('/message/sendText/store', 201, {
      key: {
        remoteJid: '5521977776666@s.whatsapp.net',
        fromMe: true,
        id: 'N1',
      },
    });
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: evolution.baseUrl,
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
    await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Duda',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
  });

  afterAll(async () => {
    await clear();
    await evolution.close();
    await app.close();
  });

  async function aConversation() {
    await request(server)
      .post(webhookUrl)
      .set('x-webhook-token', webhookToken)
      .send(contactText)
      .expect(200);
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    if (!conversation)
      throw new Error('the contact message opened no conversation');
    return conversation;
  }

  async function aConversationHandedOffByTheAgent() {
    const conversation = await aConversation();
    await app.get(HandOffConversation).execute({
      businessId: conversation.businessId,
      conversationId: conversation.id,
      reason: 'agent_cannot_help',
      summary: 'Quer saber o prazo de entrega.',
    });
  }

  async function aConversationTakenOver() {
    const conversation = await aConversation();
    await request(server)
      .post(`/conversations/${conversation.id}/takeover`)
      .set('cookie', session.cookie)
      .expect(200);
  }

  async function turnTheNoticeOn(changes: Record<string, unknown> = {}) {
    await request(server)
      .patch(`/event-subscriptions/${await theHandoffNoticeId()}`)
      .set('cookie', session.cookie)
      .send({ address: '5521977776666', ...changes })
      .expect(200);
  }

  it('sends the notice with the summary when the agent hands the conversation over', async () => {
    await turnTheNoticeOn({
      textTemplate: 'Assuma ({{data.reason}}): {{data.summary}}',
    });

    await aConversationHandedOffByTheAgent();

    await vi.waitFor(
      () =>
        expect(evolution.requests.map(({ body }) => body)).toContainEqual({
          number: '5521977776666',
          text: 'Assuma (agent_cannot_help): Quer saber o prazo de entrega.',
        }),
      { timeout: 3000 },
    );
  });

  it('sends nothing when the human takes over the conversation', async () => {
    await turnTheNoticeOn();

    await aConversationTakenOver();

    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(evolution.requests).toEqual([]);
  });

  it('sends nothing while the notice is off', async () => {
    await turnTheNoticeOn({ enabled: false });

    await aConversationHandedOffByTheAgent();

    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(evolution.requests).toEqual([]);
  });
});
