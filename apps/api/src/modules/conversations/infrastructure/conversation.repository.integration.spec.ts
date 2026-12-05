import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Agent } from '../../agent/domain/agent.entity.js';
import { AgentRepository } from '../../agent/infrastructure/agent.repository.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { Contact } from '../domain/contact.entity.js';
import {
  Conversation,
  type ConversationOwner,
  type ConversationOwnershipReason,
} from '../domain/conversation.entity.js';
import type { MessageAuthor } from '../domain/message.entity.js';
import { ContactRepository } from './contact.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import {
  contacts,
  conversationOwners,
  conversationReads,
  conversations,
  messages,
} from './conversations.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { users } from '../../users/infrastructure/users.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('ConversationRepository', () => {
  let app: INestApplication;
  let repository: ConversationRepository;
  let contactRepository: ContactRepository;
  let database: DatabaseClient;

  async function clearTables() {
    await database.db.delete(conversationReads);
    await database.db.delete(messages);
    await database.db.delete(users).where(eq(users.businessId, businessId));
    await database.db.delete(conversationOwners);
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
    await database.db.delete(agents);
  }

  async function aContact(): Promise<Contact> {
    const channelConnectionId = randomUUIDv7();
    const now = new Date();
    const credentialId = randomUUIDv7();
    await database.db.insert(credentials).values({
      businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(channelConnections).values({
      businessId,
      id: channelConnectionId,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    return contactRepository.addIfAbsent(
      Contact.create({
        businessId,
        channelConnectionId,
        address: '100000000000001@lid',
        channelDetails: { channel: 'whatsapp' },
      }),
    );
  }

  async function aUser(): Promise<string> {
    const id = randomUUIDv7();
    const now = new Date();
    await database.db.insert(users).values({
      id,
      businessId,
      name: 'Ana',
      email: `ana-${id}@loja.com`,
      passwordHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    return id;
  }

  /** Stores a conversation with one contact message, sent at the given time. */
  async function aConversationWithMessageAt(sentAt: Date): Promise<string> {
    const contact = await aContact();
    const started = await repository.addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'human' },
        lastMessageAt: sentAt,
      }),
    );
    await aMessageAt(started.id, contact.channelConnectionId, sentAt);
    return started.id;
  }

  async function aMessageAt(
    conversationId: string,
    channelConnectionId: string,
    sentAt: Date,
  ) {
    const now = new Date();
    await database.db.insert(messages).values({
      id: randomUUIDv7(),
      businessId,
      channelConnectionId,
      conversationId,
      externalId: randomUUIDv7(),
      direction: 'inbound',
      author: 'contact',
      status: 'received',
      content: 'Oi',
      sentAt,
      createdAt: now,
      updatedAt: now,
    });
    await repository.touch(businessId, conversationId, sentAt);
  }

  async function isUnreadFor(userId: string, conversationId: string) {
    const items = await repository.list({
      businessId,
      userId,
      search: null,
      owner: null,
      before: null,
      limit: 10,
    });
    return items.find((item) => item.id === conversationId)?.unread;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ConversationRepository, ContactRepository, AgentRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ConversationRepository);
    contactRepository = app.get(ContactRepository);
    database = app.get(DatabaseClient);
    await database.db
      .insert(businesses)
      .values({
        id: businessId,
        name: 'Loja',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('keeps a single conversation when the same contact starts one at the same time', async () => {
    const contact = await aContact();
    const start = () =>
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'human' },
        lastMessageAt: new Date(),
      });

    const [first, second] = await Promise.all([
      repository.addIfAbsent(start()),
      repository.addIfAbsent(start()),
    ]);

    expect(first).toEqual(second);
    expect(await database.db.select().from(conversations)).toHaveLength(1);
    expect(await database.db.select().from(conversationOwners)).toHaveLength(1);
  });

  it('opens the first ownership with the owner the conversation started with', async () => {
    const contact = await aContact();
    const agent = Agent.create({
      businessId,
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentRepository).save(agent);

    const started = await repository.addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'agent', agentId: agent.id },
        lastMessageAt: new Date(),
      }),
    );

    expect((await repository.findById(businessId, started.id))?.owner).toEqual({
      type: 'agent',
      agentId: agent.id,
    });
    const [ownership] = await database.db.select().from(conversationOwners);
    expect(ownership).toMatchObject({
      conversationId: started.id,
      ownerType: 'agent',
      agentId: agent.id,
      endedAt: null,
    });
  });

  it('closes the open ownership and opens one for the new owner', async () => {
    const contact = await aContact();
    const agent = Agent.create({
      businessId,
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentRepository).save(agent);
    const started = await repository.addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'agent', agentId: agent.id },
        lastMessageAt: new Date(),
      }),
    );

    await repository.changeOwner(
      businessId,
      started.id,
      { type: 'human' },
      'human_takeover',
    );

    expect((await repository.findById(businessId, started.id))?.owner).toEqual({
      type: 'human',
    });
    const ownerships = await database.db
      .select()
      .from(conversationOwners)
      .orderBy(conversationOwners.startedAt);
    expect(ownerships).toMatchObject([
      { ownerType: 'agent', agentId: agent.id, endedAt: expect.any(Date) },
      { ownerType: 'human', agentId: null, endedAt: null },
    ]);
    expect(ownerships[1]?.startedAt).toEqual(ownerships[0]?.endedAt);
  });

  it('finds the last agent that owned the conversation', async () => {
    const contact = await aContact();
    const agent = Agent.create({
      businessId,
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentRepository).save(agent);
    const started = await repository.addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'human' },
        lastMessageAt: new Date(),
      }),
    );

    expect(await repository.lastAgentOf(businessId, started.id)).toBeNull();

    await repository.changeOwner(
      businessId,
      started.id,
      { type: 'agent', agentId: agent.id },
      'release',
    );
    await repository.changeOwner(
      businessId,
      started.id,
      { type: 'human' },
      'human_takeover',
    );

    expect(await repository.lastAgentOf(businessId, started.id)).toBe(agent.id);
  });

  it('keeps the latest time when an older message arrives late', async () => {
    const contact = await aContact();
    const latest = new Date('2026-11-29T14:32:00Z');
    const started = await repository.addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
        owner: { type: 'human' },
        lastMessageAt: latest,
      }),
    );

    await repository.touch(
      businessId,
      started.id,
      new Date('2026-11-29T14:20:00Z'),
    );

    const [row] = await database.db.select().from(conversations);
    expect(row?.lastMessageAt).toEqual(latest);
  });

  it('keeps one read per user and conversation, at the latest time', async () => {
    const userId = await aUser();
    const conversationId = await aConversationWithMessageAt(
      new Date('2026-11-30T16:07:00Z'),
    );
    const latest = new Date('2026-11-30T16:20:00Z');

    await repository.markRead(
      businessId,
      conversationId,
      userId,
      new Date('2026-11-30T16:10:00Z'),
    );
    await repository.markRead(businessId, conversationId, userId, latest);

    const reads = await database.db.select().from(conversationReads);
    expect(reads).toMatchObject([{ conversationId, userId, readAt: latest }]);
  });

  it('lists a conversation as unread until the user reads it', async () => {
    const userId = await aUser();
    const conversationId = await aConversationWithMessageAt(
      new Date('2026-11-30T16:07:00Z'),
    );

    expect(await isUnreadFor(userId, conversationId)).toBe(true);

    await repository.markRead(
      businessId,
      conversationId,
      userId,
      new Date('2026-11-30T16:10:00Z'),
    );

    expect(await isUnreadFor(userId, conversationId)).toBe(false);
  });

  it('lists a read conversation as unread again when a message arrives after the read', async () => {
    const userId = await aUser();
    const conversationId = await aConversationWithMessageAt(
      new Date('2026-11-30T16:07:00Z'),
    );
    await repository.markRead(
      businessId,
      conversationId,
      userId,
      new Date('2026-11-30T16:10:00Z'),
    );
    const [conversation] = await database.db.select().from(conversations);

    await aMessageAt(
      conversationId,
      conversation?.channelConnectionId ?? '',
      new Date('2026-11-30T16:12:00Z'),
    );

    expect(await isUnreadFor(userId, conversationId)).toBe(true);
  });

  it('keeps the read of each user apart', async () => {
    const ana = await aUser();
    const bruno = await aUser();
    const conversationId = await aConversationWithMessageAt(
      new Date('2026-11-30T16:07:00Z'),
    );

    await repository.markRead(
      businessId,
      conversationId,
      ana,
      new Date('2026-11-30T16:10:00Z'),
    );

    expect(await isUnreadFor(ana, conversationId)).toBe(false);
    expect(await isUnreadFor(bruno, conversationId)).toBe(true);
  });

  describe('insights', () => {
    const timeZone = 'America/Sao_Paulo';
    // 2026-11-20 is a whole local day in São Paulo (UTC-3).
    const dayWindow = {
      businessId,
      from: new Date('2026-11-20T03:00:00Z'),
      to: new Date('2026-11-21T03:00:00Z'),
      previousFrom: new Date('2026-11-19T03:00:00Z'),
      previousTo: new Date('2026-11-20T03:00:00Z'),
      timeZone,
      interval: 'day' as const,
    };

    async function anAgentOwner(): Promise<ConversationOwner> {
      const agent = Agent.create({
        businessId,
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      });
      await app.get(AgentRepository).save(agent);
      return { type: 'agent', agentId: agent.id };
    }

    async function aConversation(owner: ConversationOwner) {
      const contact = await aContact();
      const started = await repository.addIfAbsent(
        Conversation.start({
          businessId,
          channelConnectionId: contact.channelConnectionId,
          contactId: contact.id,
          owner,
          lastMessageAt: new Date('2026-11-01T00:00:00Z'),
        }),
      );
      return {
        id: started.id,
        channelConnectionId: contact.channelConnectionId,
      };
    }

    async function say(
      conversation: { id: string; channelConnectionId: string },
      author: MessageAuthor,
      sentAt: string,
    ) {
      const now = new Date();
      await database.db.insert(messages).values({
        id: randomUUIDv7(),
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId: randomUUIDv7(),
        direction: author === 'contact' ? 'inbound' : 'outbound',
        author,
        status: author === 'contact' ? 'received' : 'sent',
        content: 'Oi',
        sentAt: new Date(sentAt),
        createdAt: now,
        updatedAt: now,
      });
    }

    /** Hands the conversation to the owner at the given time, closing the open ownership. */
    async function handTo(
      conversation: { id: string },
      owner: ConversationOwner,
      reason: ConversationOwnershipReason,
      startedAt: string,
    ) {
      const at = new Date(startedAt);
      await database.db
        .update(conversationOwners)
        .set({ endedAt: at })
        .where(eq(conversationOwners.conversationId, conversation.id));
      await database.db.insert(conversationOwners).values({
        id: randomUUIDv7(),
        businessId,
        conversationId: conversation.id,
        ownerType: owner.type,
        agentId: owner.type === 'agent' ? owner.agentId : null,
        reason,
        summary: null,
        startedAt: at,
        endedAt: null,
        createdAt: at,
        updatedAt: at,
      });
    }

    it('counts conversations with a contact message in the window and in the previous window', async () => {
      const agent = await anAgentOwner();
      await say(await aConversation(agent), 'contact', '2026-11-20T12:00:00Z');
      await say(await aConversation(agent), 'contact', '2026-11-20T13:00:00Z');
      await say(await aConversation(agent), 'contact', '2026-11-19T13:00:00Z');
      const onlyTheAgent = await aConversation(agent);
      await say(onlyTheAgent, 'agent', '2026-11-20T14:00:00Z');

      const insights = await repository.insights(dayWindow);

      expect(insights.conversations).toEqual({
        current: 2,
        previous: 1,
        takenOver: 0,
      });
    });

    it('counts as resolved by the agent only conversations the agent answered without a human', async () => {
      const agent = await anAgentOwner();
      const answered = await aConversation(agent);
      await say(answered, 'contact', '2026-11-20T12:00:00Z');
      await say(answered, 'agent', '2026-11-20T12:01:00Z');
      const unanswered = await aConversation(agent);
      await say(unanswered, 'contact', '2026-11-20T13:00:00Z');
      const withHumanSinceBefore = await aConversation({ type: 'human' });
      await say(withHumanSinceBefore, 'contact', '2026-11-20T14:00:00Z');
      await say(withHumanSinceBefore, 'agent', '2026-11-20T14:01:00Z');
      const handedOffAndReleased = await aConversation(agent);
      await say(handedOffAndReleased, 'contact', '2026-11-20T15:00:00Z');
      await say(handedOffAndReleased, 'agent', '2026-11-20T15:01:00Z');
      await handTo(
        handedOffAndReleased,
        { type: 'human' },
        'customer_asked_for_human',
        '2026-11-20T15:05:00Z',
      );
      await handTo(
        handedOffAndReleased,
        agent,
        'release',
        '2026-11-20T16:00:00Z',
      );

      const insights = await repository.insights(dayWindow);

      expect(insights.conversations.current).toBe(4);
      expect(insights.resolvedByAgent).toBe(1);
    });

    it('leaves conversations a human took over out of what the agent could resolve', async () => {
      const agent = await anAgentOwner();
      const answered = await aConversation(agent);
      await say(answered, 'contact', '2026-11-20T12:00:00Z');
      await say(answered, 'agent', '2026-11-20T12:01:00Z');
      const takenOver = await aConversation(agent);
      await say(takenOver, 'contact', '2026-11-20T13:00:00Z');
      await handTo(
        takenOver,
        { type: 'human' },
        'human_takeover',
        '2026-11-20T13:02:00Z',
      );
      const handedOff = await aConversation(agent);
      await say(handedOff, 'contact', '2026-11-20T14:00:00Z');
      await handTo(
        handedOff,
        { type: 'human' },
        'customer_asked_for_human',
        '2026-11-20T14:02:00Z',
      );

      const insights = await repository.insights(dayWindow);

      expect(insights.conversations).toEqual({
        current: 3,
        previous: 0,
        takenOver: 1,
      });
      expect(insights.resolvedByAgent).toBe(1);
    });

    it('separates agent handoffs from human takeovers', async () => {
      const agent = await anAgentOwner();
      await handTo(
        await aConversation(agent),
        { type: 'human' },
        'agent_cannot_help',
        '2026-11-20T10:00:00Z',
      );
      await handTo(
        await aConversation(agent),
        { type: 'human' },
        'human_takeover',
        '2026-11-20T11:00:00Z',
      );
      await handTo(
        await aConversation(agent),
        { type: 'human' },
        'agent_cannot_help',
        '2026-11-19T11:00:00Z',
      );

      const insights = await repository.insights(dayWindow);

      expect(insights.handedOff).toBe(1);
      expect(insights.humanTakeovers).toBe(1);
      expect(insights.handoffsByReason).toEqual(
        expect.arrayContaining([
          { reason: 'agent_cannot_help', count: 1 },
          { reason: 'human_takeover', count: 1 },
        ]),
      );
      expect(insights.handoffsByReason).toHaveLength(2);
    });

    it('buckets messages by local hour, including empty hours', async () => {
      const conversation = await aConversation(await anAgentOwner());
      await say(conversation, 'contact', '2026-12-04T05:30:00Z');
      await say(conversation, 'agent', '2026-12-04T05:40:00Z');

      const insights = await repository.insights({
        ...dayWindow,
        from: new Date('2026-12-04T03:00:00Z'),
        to: new Date('2026-12-04T06:00:00Z'),
        interval: 'hour',
      });

      expect(insights.messagesByInterval).toEqual([
        {
          startsAt: new Date('2026-12-04T03:00:00Z'),
          contact: 0,
          agent: 0,
          human: 0,
        },
        {
          startsAt: new Date('2026-12-04T04:00:00Z'),
          contact: 0,
          agent: 0,
          human: 0,
        },
        {
          startsAt: new Date('2026-12-04T05:00:00Z'),
          contact: 1,
          agent: 1,
          human: 0,
        },
      ]);
    });

    it('buckets by local day so a 23:30 message stays on its local day', async () => {
      const conversation = await aConversation(await anAgentOwner());
      await say(conversation, 'contact', '2026-11-21T02:30:00Z');

      const insights = await repository.insights(dayWindow);

      expect(insights.messagesByInterval).toEqual([
        {
          startsAt: new Date('2026-11-20T03:00:00Z'),
          contact: 1,
          agent: 0,
          human: 0,
        },
      ]);
    });

    it('lists conversations awaiting a human, oldest first, only when the contact spoke last', async () => {
      const agent = await anAgentOwner();
      const recent = await aConversation(agent);
      await say(recent, 'contact', '2026-11-20T09:00:00Z');
      await handTo(
        recent,
        { type: 'human' },
        'customer_asked_for_human',
        '2026-11-20T09:05:00Z',
      );
      const answeredByHuman = await aConversation(agent);
      await say(answeredByHuman, 'contact', '2026-11-20T07:00:00Z');
      await handTo(
        answeredByHuman,
        { type: 'human' },
        'human_takeover',
        '2026-11-20T08:00:00Z',
      );
      await say(answeredByHuman, 'human', '2026-11-20T08:00:00Z');
      const oldest = await aConversation(agent);
      await say(oldest, 'contact', '2026-11-20T06:00:00Z');
      await handTo(
        oldest,
        { type: 'human' },
        'agent_run_failed',
        '2026-11-20T06:01:00Z',
      );

      const { awaitingHuman } = await repository.insights(dayWindow);

      expect(awaitingHuman.count).toBe(2);
      expect(
        awaitingHuman.oldest.map(({ conversationId, reason, since }) => ({
          conversationId,
          reason,
          since,
        })),
      ).toEqual([
        {
          conversationId: oldest.id,
          reason: 'agent_run_failed',
          since: new Date('2026-11-20T06:01:00Z'),
        },
        {
          conversationId: recent.id,
          reason: 'customer_asked_for_human',
          since: new Date('2026-11-20T09:05:00Z'),
        },
      ]);
      expect(awaitingHuman.oldest[0]?.contact.address).toBe(
        '100000000000001@lid',
      );
    });

    it('ignores other businesses', async () => {
      const agent = await anAgentOwner();
      const conversation = await aConversation(agent);
      await say(conversation, 'contact', '2026-11-20T12:00:00Z');
      await say(conversation, 'agent', '2026-11-20T12:01:00Z');
      await handTo(
        conversation,
        { type: 'human' },
        'customer_asked_for_human',
        '2026-11-20T12:05:00Z',
      );

      const insights = await repository.insights({
        ...dayWindow,
        businessId: '00000000-0000-7000-8000-00000000b002',
      });

      expect(insights.conversations).toEqual({
        current: 0,
        previous: 0,
        takenOver: 0,
      });
      expect(insights.handedOff).toBe(0);
      expect(insights.handoffsByReason).toEqual([]);
      expect(insights.messagesByInterval).toEqual([
        {
          startsAt: new Date('2026-11-20T03:00:00Z'),
          contact: 0,
          agent: 0,
          human: 0,
        },
      ]);
      expect(insights.awaitingHuman).toEqual({ count: 0, oldest: [] });
    });
  });
});
