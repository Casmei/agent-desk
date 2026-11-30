import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Agent } from '../../agent/domain/agent.entity.js';
import { AgentRepository } from '../../agent/infrastructure/agent.repository.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { ContactRepository } from './contact.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import {
  contacts,
  conversationOwners,
  conversations,
} from './conversations.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('ConversationRepository', () => {
  let app: INestApplication;
  let repository: ConversationRepository;
  let contactRepository: ContactRepository;
  let database: DatabaseClient;

  async function clearTables() {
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

    await repository.changeOwner(businessId, started.id, { type: 'human' });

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

    await repository.changeOwner(businessId, started.id, {
      type: 'agent',
      agentId: agent.id,
    });
    await repository.changeOwner(businessId, started.id, { type: 'human' });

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
});
