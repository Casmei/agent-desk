import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../src/modules/agent/application/debounce-window.port.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import {
  contactText,
  ownMessage,
} from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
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

describe('POST /conversations/:conversationId/release', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let debounceQueue: Queue;
  let webhookUrl: string;
  let webhookToken: string;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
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

  function release(conversationId: string) {
    return request(server)
      .post(`/conversations/${conversationId}/release`)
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
    await app.close();
  });

  it('hands the conversation back to the agent, and the next contact message opens the window', async () => {
    const agentId = await anAgentId();
    await sendWebhook(contactText);
    await sendWebhook(ownMessage);
    await debounceQueue.obliterate({ force: true });
    const conversationId = await theConversationId();

    const response = await release(conversationId).expect(200);

    expect(response.body).toEqual({
      conversationId,
      owner: { type: 'agent', agentId },
      released: true,
    });
    const next = structuredClone(contactText) as typeof contactText;
    next.data.key.id = 'TESTMSG00000099';
    await sendWebhook(next);
    expect(await debounceQueue.getJobs(['delayed'])).toMatchObject([
      { data: { conversationId } },
    ]);
  });

  it('records why each ownership started', async () => {
    await anAgentId();
    await sendWebhook(contactText);
    await sendWebhook(ownMessage);
    const conversationId = await theConversationId();

    await release(conversationId).expect(200);

    const ownerships = await request(server)
      .get(`/conversations/${conversationId}/ownerships`)
      .set('cookie', session.cookie)
      .expect(200);
    expect(ownerships.body).toMatchObject([
      { owner: { type: 'agent' }, reason: 'conversation_started' },
      { owner: { type: 'human' }, reason: 'human_takeover' },
      { owner: { type: 'agent' }, reason: 'release' },
    ]);
  });

  it('changes nothing and says so when the agent already owns the conversation', async () => {
    const agentId = await anAgentId();
    await sendWebhook(contactText);
    const conversationId = await theConversationId();

    const response = await release(conversationId).expect(200);

    expect(response.body).toEqual({
      conversationId,
      owner: { type: 'agent', agentId },
      released: false,
    });
    expect(
      await app.get(DatabaseClient).db.select().from(conversationOwners),
    ).toHaveLength(1);
  });

  it('answers 409 for a conversation that never had an agent', async () => {
    await sendWebhook(contactText);

    await release(await theConversationId()).expect(409);
  });

  it('answers 404 for an unknown conversation', async () => {
    await release('0197c4e0-0000-7000-8000-000000000000').expect(404);
  });
});
