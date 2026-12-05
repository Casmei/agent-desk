import { randomUUIDv7 } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Agent } from '../src/modules/agent/domain/agent.entity.js';
import { AgentPort } from '../src/modules/agent/application/agent.port.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { ConversationPort } from '../src/modules/conversations/application/conversation.port.js';
import { AUDIO_CONTENT } from '../src/modules/conversations/domain/message.entity.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import {
  attachments,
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

describe('reading conversations', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let database: DatabaseClient;
  let channelConnectionId: string;

  async function clearTables() {
    await database.db.delete(messages);
    await database.db.delete(conversationOwners);
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(agents);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
  }

  async function aConnection(): Promise<string> {
    const now = new Date();
    const credentialId = randomUUIDv7();
    await database.db.insert(credentials).values({
      businessId: session.businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      createdAt: now,
      updatedAt: now,
    });
    const id = randomUUIDv7();
    await database.db.insert(channelConnections).values({
      businessId: session.businessId,
      id,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    return id;
  }

  /** Stores a conversation owned by a human whose last message is the last text given. */
  async function aConversation({
    profileName,
    texts,
    lastMessageAt,
  }: {
    profileName: string;
    texts: string[];
    lastMessageAt: string;
  }): Promise<string> {
    const now = new Date();
    const contactId = randomUUIDv7();
    await database.db.insert(contacts).values({
      businessId: session.businessId,
      id: contactId,
      channelConnectionId,
      address: `${contactId}@lid`,
      channelDetails: { channel: 'whatsapp', profileName },
      createdAt: now,
      updatedAt: now,
    });
    const id = randomUUIDv7();
    await database.db.insert(conversations).values({
      businessId: session.businessId,
      id,
      channelConnectionId,
      contactId,
      lastMessageAt: new Date(lastMessageAt),
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(conversationOwners).values({
      businessId: session.businessId,
      id: randomUUIDv7(),
      conversationId: id,
      ownerType: 'human',
      agentId: null,
      reason: 'conversation_started',
      startedAt: now,
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const last = new Date(lastMessageAt).getTime();
    await database.db.insert(messages).values(
      texts.map((text, index) => ({
        id: randomUUIDv7(),
        businessId: session.businessId,
        channelConnectionId,
        conversationId: id,
        externalId: randomUUIDv7(),
        direction: 'inbound' as const,
        author: 'contact' as const,
        status: 'received' as const,
        content: text,
        sentAt: new Date(last - (texts.length - 1 - index) * 60_000),
        createdAt: now,
        updatedAt: now,
      })),
    );
    return id;
  }

  function get(path: string, query: Record<string, string> = {}) {
    return request(server).get(path).query(query).set('cookie', session.cookie);
  }

  function list(query: Record<string, string> = {}) {
    return get('/conversations', query);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
    database = app.get(DatabaseClient);
  });

  beforeEach(async () => {
    await clearTables();
    channelConnectionId = await aConnection();
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('lists conversations by their last message, newest first', async () => {
    const older = await aConversation({
      profileName: 'Carlos Lima',
      texts: ['Perfeito, obrigado pela ajuda!'],
      lastMessageAt: '2026-11-29T14:20:00Z',
    });
    const newer = await aConversation({
      profileName: 'Mariana Souza',
      texts: ['Oi!', 'Tem o tênis 38 na cor preta?'],
      lastMessageAt: '2026-11-29T14:32:00Z',
    });

    const response = await list().expect(200);

    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([
      newer,
      older,
    ]);
    expect(response.body.items[0]).toEqual({
      id: newer,
      channelConnectionId,
      lastMessageAt: '2026-11-29T14:32:00.000Z',
      contact: {
        id: expect.any(String),
        address: expect.any(String),
        details: { channel: 'whatsapp', profileName: 'Mariana Souza' },
      },
      lastMessage: {
        author: 'contact',
        content: 'Tem o tênis 38 na cor preta?',
        isAudio: false,
        status: 'received',
        sentAt: '2026-11-29T14:32:00.000Z',
      },
      owner: { type: 'human' },
      unread: true,
    });
    expect(response.body.nextCursor).toBeNull();
  });

  it('pages with the cursor without repeating conversations', async () => {
    const sameTime = '2026-11-29T14:00:00Z';
    const ids = [
      await aConversation({
        profileName: 'A',
        texts: ['a'],
        lastMessageAt: sameTime,
      }),
      await aConversation({
        profileName: 'B',
        texts: ['b'],
        lastMessageAt: sameTime,
      }),
      await aConversation({
        profileName: 'C',
        texts: ['c'],
        lastMessageAt: '2026-11-29T13:00:00Z',
      }),
    ];

    const first = await list({ limit: '2' }).expect(200);
    const second = await list({
      limit: '2',
      cursor: first.body.nextCursor,
    }).expect(200);

    const seen = [...first.body.items, ...second.body.items].map(
      (item: { id: string }) => item.id,
    );
    expect(seen).toHaveLength(3);
    expect(new Set(seen)).toEqual(new Set(ids));
    expect(second.body.nextCursor).toBeNull();
  });

  it('finds conversations by contact name ignoring accents', async () => {
    const julia = await aConversation({
      profileName: 'Júlia Andrade',
      texts: ['Qual o prazo pra Contagem?'],
      lastMessageAt: '2026-11-29T13:58:00Z',
    });
    await aConversation({
      profileName: 'Rafael Nunes',
      texts: ['Quero falar com uma pessoa'],
      lastMessageAt: '2026-11-29T13:41:00Z',
    });

    const response = await list({ q: 'julia' }).expect(200);

    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([
      julia,
    ]);
  });

  it('finds conversations by the text of any message', async () => {
    const beatriz = await aConversation({
      profileName: 'Beatriz Rocha',
      texts: ['Vocês aceitam Pix?', 'Obrigada!'],
      lastMessageAt: '2026-11-29T12:15:00Z',
    });
    await aConversation({
      profileName: 'Pedro Alves',
      texts: ['Bom dia'],
      lastMessageAt: '2026-11-29T11:02:00Z',
    });

    const response = await list({ q: 'pix' }).expect(200);

    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([
      beatriz,
    ]);
  });

  it('filters conversations by owner', async () => {
    const withHuman = await aConversation({
      profileName: 'Rafael Nunes',
      texts: ['Quero falar com uma pessoa'],
      lastMessageAt: '2026-11-29T13:41:00Z',
    });

    const human = await list({ owner: 'human' }).expect(200);
    const agent = await list({ owner: 'agent' }).expect(200);

    expect(human.body.items.map((item: { id: string }) => item.id)).toEqual([
      withHuman,
    ]);
    expect(agent.body.items).toEqual([]);
  });

  it('rejects an invalid cursor', async () => {
    await list({ cursor: 'not-a-cursor' }).expect(400);
  });

  it('returns one conversation with its contact, last message and owner', async () => {
    const id = await aConversation({
      profileName: 'Mariana Souza',
      texts: ['Tem o tênis 38 na cor preta?'],
      lastMessageAt: '2026-11-29T14:32:00Z',
    });

    const response = await get(`/conversations/${id}`).expect(200);

    expect(response.body).toEqual({
      id,
      channelConnectionId,
      lastMessageAt: '2026-11-29T14:32:00.000Z',
      contact: {
        id: expect.any(String),
        address: expect.any(String),
        details: { channel: 'whatsapp', profileName: 'Mariana Souza' },
      },
      lastMessage: {
        author: 'contact',
        content: 'Tem o tênis 38 na cor preta?',
        isAudio: false,
        status: 'received',
        sentAt: '2026-11-29T14:32:00.000Z',
      },
      owner: { type: 'human' },
    });
  });

  it('answers 404 on every read route for an unknown conversation', async () => {
    const unknown = '0197c4e0-0000-7000-8000-000000000000';

    await get(`/conversations/${unknown}`).expect(404);
    await get(`/conversations/${unknown}/messages`).expect(404);
    await get(`/conversations/${unknown}/ownerships`).expect(404);
  });

  it('pages the messages of a conversation from the newest to the oldest', async () => {
    const id = await aConversation({
      profileName: 'Mariana Souza',
      texts: ['primeira', 'segunda', 'terceira'],
      lastMessageAt: '2026-11-29T14:32:00Z',
    });

    const first = await get(`/conversations/${id}/messages`, {
      limit: '2',
    }).expect(200);
    const second = await get(`/conversations/${id}/messages`, {
      limit: '2',
      cursor: first.body.nextCursor,
    }).expect(200);

    expect(first.body.items[0]).toEqual({
      id: expect.any(String),
      direction: 'inbound',
      author: 'contact',
      content: 'terceira',
      isAudio: false,
      attachment: null,
      inReplyTo: null,
      status: 'received',
      sentAt: '2026-11-29T14:32:00.000Z',
    });
    expect(
      [...first.body.items, ...second.body.items].map(
        (message: { content: string }) => message.content,
      ),
    ).toEqual(['terceira', 'segunda', 'primeira']);
    expect(second.body.nextCursor).toBeNull();
  });

  it('marks an audio message in the thread', async () => {
    const id = await aConversation({
      profileName: 'Pedro Alves',
      texts: [AUDIO_CONTENT],
      lastMessageAt: '2026-11-29T11:02:00Z',
    });

    const response = await get(`/conversations/${id}/messages`).expect(200);

    expect(response.body.items[0]).toMatchObject({ isAudio: true });
  });

  it('returns the image attached to a message in the thread', async () => {
    const id = await aConversation({
      profileName: 'Dudinha',
      texts: ['Olha ele aqui'],
      lastMessageAt: '2026-11-29T14:27:00Z',
    });
    const [message] = await database.db.select().from(messages);
    await database.db.insert(attachments).values({
      id: randomUUIDv7(),
      businessId: session.businessId,
      messageId: message?.id ?? '',
      fileType: 'image',
      externalUrl: 'https://loja.example/c71.jpg',
      createdAt: new Date(),
    });

    const response = await get(`/conversations/${id}/messages`).expect(200);

    expect(response.body.items[0]).toMatchObject({
      content: 'Olha ele aqui',
      attachment: { fileType: 'image', url: 'https://loja.example/c71.jpg' },
    });
  });

  it('rejects an invalid message cursor', async () => {
    const id = await aConversation({
      profileName: 'Mariana Souza',
      texts: ['Oi'],
      lastMessageAt: '2026-11-29T14:32:00Z',
    });

    await get(`/conversations/${id}/messages`, { cursor: 'xyz' }).expect(400);
  });

  it('lists the ownerships of a conversation from the oldest to the current one', async () => {
    const id = await aConversation({
      profileName: 'Mariana Souza',
      texts: ['Oi'],
      lastMessageAt: '2026-11-29T14:32:00Z',
    });
    const agent = Agent.create({
      businessId: session.businessId,
      name: 'Agente de vendas',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentPort).save(agent);
    const conversationPort = app.get(ConversationPort);
    await conversationPort.changeOwner(
      session.businessId,
      id,
      { type: 'agent', agentId: agent.id },
      'release',
    );
    await conversationPort.changeOwner(
      session.businessId,
      id,
      { type: 'human' },
      'human_takeover',
    );

    const response = await get(`/conversations/${id}/ownerships`).expect(200);

    expect(response.body).toEqual([
      {
        owner: { type: 'human' },
        reason: 'conversation_started',
        summary: null,
        startedAt: expect.any(String),
        endedAt: expect.any(String),
      },
      {
        owner: { type: 'agent', agentId: agent.id },
        reason: 'release',
        summary: null,
        startedAt: expect.any(String),
        endedAt: expect.any(String),
      },
      {
        owner: { type: 'human' },
        reason: 'human_takeover',
        summary: null,
        startedAt: expect.any(String),
        endedAt: null,
      },
    ]);
  });

  describe('insights', () => {
    const window = {
      from: '2026-11-20T03:00:00.000Z',
      to: '2026-11-21T03:00:00.000Z',
      previousFrom: '2026-11-19T03:00:00.000Z',
      previousTo: '2026-11-20T03:00:00.000Z',
      timeZone: 'America/Sao_Paulo',
      interval: 'day',
    };

    it('returns the insights of the business', async () => {
      const id = await aConversation({
        profileName: 'Mariana Souza',
        texts: ['Quero falar com uma pessoa'],
        lastMessageAt: '2026-11-20T12:00:00.000Z',
      });

      const response = await get('/conversations/insights', window).expect(200);

      expect(response.body).toMatchObject({
        conversations: { current: 1, previous: 0 },
        resolvedByAgent: 0,
        handedOff: 0,
        humanTakeovers: 0,
        handoffsByReason: [],
        messagesByInterval: [
          {
            startsAt: '2026-11-20T03:00:00.000Z',
            contact: 1,
            agent: 0,
            human: 0,
          },
        ],
        awaitingHuman: {
          count: 1,
          oldest: [
            {
              conversationId: id,
              reason: 'conversation_started',
              contact: { details: { profileName: 'Mariana Souza' } },
            },
          ],
        },
      });
    });

    it('rejects insights when from is not before to', async () => {
      await get('/conversations/insights', {
        ...window,
        to: window.from,
      }).expect(400);
    });

    it('rejects a previous window longer than the 30-day period', async () => {
      await get('/conversations/insights', {
        ...window,
        previousFrom: '2000-01-01T00:00:00.000Z',
        interval: 'hour',
      }).expect(400);
    });

    it('rejects an invalid time zone', async () => {
      await get('/conversations/insights', {
        ...window,
        timeZone: 'Mars/Olympus',
      }).expect(400);
    });
  });
});
