import { randomUUIDv7 } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication, LoggerService } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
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
import {
  call,
  connectionUpdate,
  contactAudio,
  contactImage,
  contactReply,
  contactText,
  groupMessage,
  ownMessage,
  statusMessage,
} from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../src/modules/agent/application/debounce-window.port.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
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

class CapturingLogger implements LoggerService {
  readonly entries: string[] = [];
  log = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  warn = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  error = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
}

describe('POST /webhooks/evolution/:connectionId', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let url: string;
  let webhookToken: string;
  let debounceQueue: Queue;
  let receiver: WebhookReceiver;
  const logger = new CapturingLogger();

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

  function send(payload: object) {
    return request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(payload)
      .expect(200);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useLogger(logger);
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
    const created = await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    url = `/webhooks/evolution/${created.body.id}`;
    webhookToken = created.body.webhookToken;
  });

  afterAll(async () => {
    await clearTables();
    await debounceQueue.obliterate({ force: true });
    await receiver.close();
    await app.close();
  });

  it('rejects a webhook without the token', async () => {
    await request(server).post(url).send(contactText).expect(401);
  });

  it('rejects a webhook with a wrong token', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', 'wrong-token')
      .send(contactText)
      .expect(401);
  });

  it('rejects a webhook for an unknown connection', async () => {
    await request(server)
      .post('/webhooks/evolution/0197c4e0-0000-7000-8000-000000000000')
      .set('x-webhook-token', webhookToken)
      .send(contactText)
      .expect(401);
  });

  it('does not require the admin token', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(contactText)
      .expect(200);
  });

  it('rejects a malformed message', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send({
        ...contactText,
        data: {
          ...contactText.data,
          key: { ...contactText.data.key, remoteJid: 1 },
        },
      })
      .expect(400);
  });

  it('accepts a text message and logs its kind', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(contactText)
      .expect(200);

    const logs = logger.entries.join('\n');
    expect(logs).toContain('channel inbound received');
    expect(logs).toContain('contact_message');
  });

  it('records the contact and the conversation of a contact message', async () => {
    await send(contactText);

    const { db } = app.get(DatabaseClient);
    const [contact, ...otherContacts] = await db.select().from(contacts);
    expect(otherContacts).toHaveLength(0);
    expect(contact).toMatchObject({
      address: '100000000000001@lid',
      channelDetails: {
        channel: 'whatsapp',
        profileName: 'Contato Teste',
        phone: '+5511900000001',
      },
    });
    const [conversation, ...otherConversations] = await db
      .select()
      .from(conversations);
    expect(otherConversations).toHaveLength(0);
    expect(conversation).toMatchObject({ contactId: contact?.id });
    expect(await db.select().from(conversationOwners)).toMatchObject([
      { conversationId: conversation?.id, ownerType: 'human', agentId: null },
    ]);
  });

  it('links a reply to the earlier message of the conversation it replies to', async () => {
    await send(contactText);
    await send({
      ...contactReply,
      data: {
        ...contactReply.data,
        contextInfo: {
          ...contactReply.data.contextInfo,
          stanzaId: contactText.data.key.id,
        },
      },
    });

    const { db } = app.get(DatabaseClient);
    const [replied] = await db
      .select()
      .from(messages)
      .where(eq(messages.externalId, contactText.data.key.id));
    const [reply] = await db
      .select()
      .from(messages)
      .where(eq(messages.externalId, contactReply.data.key.id));
    expect(reply?.inReplyToMessageId).toBe(replied?.id);
  });

  it('gives a new conversation to the agent once the agent exists', async () => {
    const agent = await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);

    await send(contactText);

    const { db } = app.get(DatabaseClient);
    expect(await db.select().from(conversationOwners)).toMatchObject([
      { ownerType: 'agent', agentId: agent.body.id, endedAt: null },
    ]);
  });

  it('opens the debounce window of a conversation the agent owns', async () => {
    await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);

    await send(contactText);
    await send(contactAudio);

    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    expect(await debounceQueue.getJobs(['delayed'])).toMatchObject([
      { data: { conversationId: conversation?.id } },
    ]);
  });

  it('leaves the debounce window closed when a human owns the conversation', async () => {
    await send(contactText);

    expect(await debounceQueue.getJobs(['delayed'])).toEqual([]);
  });

  it('reuses the contact and the conversation for a second message from the same address', async () => {
    await send(contactText);
    await send(contactAudio);

    const { db } = app.get(DatabaseClient);
    expect(await db.select().from(contacts)).toHaveLength(1);
    expect(await db.select().from(conversations)).toHaveLength(1);
  });

  it('records a message only once when the same webhook arrives twice', async () => {
    await send(contactText);
    await send(contactText);

    const recorded = await app.get(DatabaseClient).db.select().from(messages);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      externalId: 'TESTMSG00000001',
      direction: 'inbound',
      author: 'contact',
      content: 'Oi, vocês têm esse produto?',
      sentAt: new Date(1795800000 * 1000),
    });
  });

  async function anAgent() {
    await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
  }

  it('hands the conversation over to the human who writes from the business number', async () => {
    await anAgent();
    await send(contactText);

    await send(ownMessage);

    const { db } = app.get(DatabaseClient);
    expect(
      await db
        .select()
        .from(conversationOwners)
        .orderBy(conversationOwners.startedAt),
    ).toMatchObject([
      { ownerType: 'agent', endedAt: expect.any(Date) },
      { ownerType: 'human', agentId: null, endedAt: null },
    ]);
    expect(
      await db
        .select()
        .from(messages)
        .where(eq(messages.externalId, 'TESTMSG00000003')),
    ).toMatchObject([
      {
        direction: 'outbound',
        author: 'human',
        status: 'sent',
        content: 'Já te respondo!',
      },
    ]);
  });

  it('publishes ConversationHandedOff when the human writes from the business number', async () => {
    await request(server)
      .post('/event-subscriptions')
      .set('cookie', session.cookie)
      .send({
        eventType: 'ConversationHandedOff',
        action: 'webhook',
        url: receiver.url('/handoff'),
      })
      .expect(201);
    await anAgent();
    await send(contactText);

    await send(ownMessage);

    await vi.waitFor(() => expect(receiver.requests).toHaveLength(1), {
      timeout: 3000,
    });
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    expect(receiver.requests[0]?.body).toMatchObject({
      type: 'ConversationHandedOff',
      data: {
        conversationId: conversation?.id,
        reason: 'human_takeover',
        summary: null,
      },
    });
  });

  it('keeps the agent in charge for the echo of a message the system sent', async () => {
    await anAgent();
    await send(contactText);
    const { db } = app.get(DatabaseClient);
    const [conversation] = await db.select().from(conversations);
    if (!conversation)
      throw new Error('the contact message opened no conversation');
    const now = new Date();
    await db.insert(messages).values({
      id: randomUUIDv7(),
      businessId: conversation.businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      externalId: 'TESTMSG00000003',
      direction: 'outbound',
      author: 'agent',
      status: 'sent',
      content: 'Já te respondo!',
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await send(ownMessage);

    expect(await db.select().from(conversationOwners)).toMatchObject([
      { ownerType: 'agent', endedAt: null },
    ]);
    expect(await db.select().from(messages)).toHaveLength(2);
  });

  it.each([
    ['group', groupMessage],
    ['call', call],
    ['status', statusMessage],
    ['unsupported_content', contactImage],
  ])('discards a %s inbound and logs the reason', async (reason, payload) => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(payload)
      .expect(200);

    const lastLog = logger.entries.at(-1);
    expect(lastLog).toContain('channel inbound discarded');
    expect(lastLog).toContain(`"reason":"${reason}"`);
  });

  it('accepts other provider events', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(connectionUpdate)
      .expect(200);
  });

  it('does not log the provider api key', async () => {
    await request(server)
      .post(url)
      .set('x-webhook-token', webhookToken)
      .send(contactText)
      .expect(200);

    expect(logger.entries.join('\n')).not.toContain('fake-instance-api-key');
  });
});
